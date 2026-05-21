export const SEPOLIA = {
  chainId: "0xaa36a7",
  chainIdDecimal: 11155111,
  chainName: "Sepolia Testnet",
  nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: ["https://rpc.sepolia.org"],
  blockExplorerUrls: ["https://sepolia.etherscan.io"]
};

const MNEMONIC_WORDS = [
  "ability", "about", "absorb", "abstract", "access", "account", "across", "action",
  "adapt", "address", "agent", "anchor", "ancient", "arrow", "asset", "audit",
  "balance", "beacon", "benefit", "borrow", "bridge", "broadcast", "bundle", "castle",
  "chain", "charge", "cipher", "clarify", "client", "cloud", "confirm", "core",
  "create", "crypto", "defense", "derive", "device", "dragon", "elegant", "enable",
  "energy", "engine", "ethics", "evidence", "fabric", "filter", "forest", "future",
  "guard", "harbor", "hidden", "history", "intent", "island", "kernel", "ladder",
  "ledger", "local", "logic", "lotus", "matrix", "mirror", "mobile", "moon",
  "native", "network", "observe", "oracle", "payment", "phrase", "policy", "proof",
  "public", "quality", "radar", "receive", "record", "river", "safety", "screen",
  "secure", "shield", "signal", "signer", "stable", "straw", "supply", "token",
  "transfer", "trust", "verify", "vessel", "wallet", "wisdom", "yellow", "zero"
];

const DEMO_CHAIN = {
  label: "Sepolia",
  prefix: "0x",
  symbol: "ETH"
};

let tokenCoreStatus = "demo-fallback";

async function loadTokenCore() {
  try {
    const importer = Function("return import('@token-core/tcx-js')");
    const core = await importer();
    tokenCoreStatus = core ? "tcx-wasm-ready" : "demo-fallback";
    return core;
  } catch {
    tokenCoreStatus = "demo-fallback";
    return null;
  }
}

function randomHex(size) {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function createWallet({ name }) {
  await loadTokenCore();
  const mnemonic = createDemoMnemonic();

  return {
    id: crypto.randomUUID(),
    name: name.trim() || "Kongming Test Vault",
    chain: "sepolia",
    chainLabel: DEMO_CHAIN.label,
    symbol: DEMO_CHAIN.symbol,
    address: `${DEMO_CHAIN.prefix}${randomHex(20)}`,
    mnemonic,
    balance: 0,
    createdAt: new Date().toISOString(),
    coreStatus: tokenCoreStatus,
    mode: "local-test-profile"
  };
}

export function createDemoMnemonic(wordCount = 12) {
  const indexes = new Uint8Array(wordCount);
  crypto.getRandomValues(indexes);
  return [...indexes].map((index) => MNEMONIC_WORDS[index % MNEMONIC_WORDS.length]).join(" ");
}

export function hasInjectedWallet() {
  return typeof window !== "undefined" && Boolean(window.ethereum);
}

export async function connectInjectedWallet() {
  if (!hasInjectedWallet()) {
    throw new Error("未检测到 MetaMask 或兼容浏览器钱包");
  }

  const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
  if (!accounts?.[0]) throw new Error("未获得钱包账户授权");
  return accounts[0];
}

export async function getCurrentChainId() {
  if (!hasInjectedWallet()) return null;
  return window.ethereum.request({ method: "eth_chainId" });
}

export async function ensureSepoliaNetwork() {
  if (!hasInjectedWallet()) {
    throw new Error("请先安装或打开 MetaMask / 兼容钱包");
  }

  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: SEPOLIA.chainId }]
    });
  } catch (error) {
    if (error?.code !== 4902) throw error;
    await window.ethereum.request({
      method: "wallet_addEthereumChain",
      params: [SEPOLIA]
    });
  }
}

export async function getSepoliaBalance(address) {
  if (!hasInjectedWallet() || !address) return "0";
  const balanceHex = await window.ethereum.request({
    method: "eth_getBalance",
    params: [address, "latest"]
  });
  return weiHexToEth(balanceHex);
}

export async function sendSepoliaTransaction({ from, to, amount }) {
  const value = ethToWeiHex(amount);
  return window.ethereum.request({
    method: "eth_sendTransaction",
    params: [{ from, to, value }]
  });
}

export function validateTransfer({ from, to, amount, balance }) {
  const numericAmount = Number(amount);

  if (!from) return { ok: false, message: "请先连接测试网钱包" };
  if (!isEvmAddress(to)) return { ok: false, message: "请输入有效的 EVM 收款地址" };
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return { ok: false, message: "请输入有效转账金额" };
  }
  if (Number.isFinite(Number(balance)) && numericAmount > Number(balance)) {
    return { ok: false, message: "Sepolia ETH 余额不足" };
  }

  return { ok: true, amount: numericAmount };
}

export function isEvmAddress(address = "") {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

export function maskAddress(address = "") {
  if (!address) return "未连接";
  return `${address.slice(0, 8)}...${address.slice(-6)}`;
}

export function getCoreStatusLabel(status) {
  return status === "tcx-wasm-ready" ? "Token Core 已接入" : "Token Core 演示适配";
}

export function getExplorerTxUrl(hash) {
  return `${SEPOLIA.blockExplorerUrls[0]}/tx/${hash}`;
}

export function containsSensitiveSecret(text = "") {
  const normalized = text.trim().toLowerCase();
  const words = normalized.split(/\s+/).filter(Boolean);
  const looksLikeMnemonic = words.length >= 12 && words.every((word) => /^[a-z]+$/.test(word));
  const looksLikePrivateKey = /\b0x[a-f0-9]{64}\b/.test(normalized);
  return looksLikeMnemonic || looksLikePrivateKey;
}

export function askZhugeAgent({ prompt, account, isSepolia, balance }) {
  const input = prompt.trim();
  if (!input) return "请先告诉我你想做什么，比如创建钱包、收款、转账或检查安全风险。";
  if (containsSensitiveSecret(input)) {
    return "我检测到你可能输入了助记词或私钥。请立刻删除这段内容，不要把真实秘密交给任何 AI、网页或聊天窗口。";
  }

  const lower = input.toLowerCase();
  if (input.includes("助记词") || lower.includes("mnemonic")) {
    return "助记词只应在本地安全环境生成、离线备份、默认遮蔽展示。这个原型只生成测试助记词形式，真实钱包建议交给 Token Core / tcx-wasm 处理。";
  }
  if (input.includes("收款") || input.includes("草船") || lower.includes("receive")) {
    return account
      ? `草船收款建议：复制 ${maskAddress(account)} 作为 Sepolia 收款地址，到账后刷新余额。不要把助记词发给付款方。`
      : "草船未下水：请先连接 MetaMask，然后再复制 Sepolia 收款地址。";
  }
  if (input.includes("转账") || input.includes("发送") || lower.includes("send")) {
    if (!account) return "发箭之前先点兵：请先连接测试网钱包。";
    if (!isSepolia) return "当前网络不是 Sepolia，请先切换测试网，避免误发到主网或其他链。";
    return `当前 Sepolia 余额约 ${balance || "0"} ETH。转账前请核对地址前后 6 位、金额和钱包弹窗中的链 ID。`;
  }
  if (input.includes("安全") || input.includes("检查") || lower.includes("risk")) {
    return "安全自检：助记词不进 AI、不截图公开；签名前核对链 ID、收款地址和金额；测试网交易也要避免盲签。";
  }

  return "孔明建议：把你的意图拆成创建、收款、转账、安全检查四步。我可以帮你逐项判断，但不会接收或保存任何真实秘密。";
}

function weiHexToEth(hexValue) {
  const wei = BigInt(hexValue);
  const whole = wei / 10n ** 18n;
  const fraction = wei % 10n ** 18n;
  const fractionText = fraction.toString().padStart(18, "0").slice(0, 6).replace(/0+$/, "");
  return fractionText ? `${whole}.${fractionText}` : whole.toString();
}

function ethToWeiHex(value) {
  const [wholePart, fractionPart = ""] = String(value).trim().split(".");
  const whole = BigInt(wholePart || "0") * 10n ** 18n;
  const fractionText = `${fractionPart}000000000000000000`.slice(0, 18);
  const fraction = BigInt(fractionText || "0");
  return `0x${(whole + fraction).toString(16)}`;
}
