import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpRight,
  Bitcoin,
  Bot,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Link2,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  WalletCards
} from "lucide-react";
import heroArt from "./assets/straw-boat-agent.png";
import {
  SEPOLIA,
  askZhugeAgent,
  containsSensitiveSecret,
  connectInjectedWallet,
  createWallet,
  ensureSepoliaNetwork,
  getCoreStatusLabel,
  getCurrentChainId,
  getExplorerTxUrl,
  getSepoliaBalance,
  maskAddress,
  sendSepoliaTransaction,
  validateTransfer
} from "./core/tokenCore";

const defaultActivity = [
  { type: "receive", title: "草船收款准备", amount: "Sepolia", time: "待连接", status: "测试网" },
  { type: "send", title: "链上转账", amount: "0 ETH", time: "未发起", status: "钱包签名" },
  { type: "receive", title: "诸葛亮 Agent", amount: "Risk 68", time: "在线", status: "风控提示" }
];

function App() {
  const [wallet, setWallet] = useState(null);
  const [walletName, setWalletName] = useState("Kongming Test Vault");
  const [account, setAccount] = useState("");
  const [chainId, setChainId] = useState("");
  const [balance, setBalance] = useState("0");
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("0.001");
  const [memo, setMemo] = useState("草船测试转账");
  const [dcaBudget, setDcaBudget] = useState("100");
  const [dcaFrequency, setDcaFrequency] = useState("weekly");
  const [btcPrice, setBtcPrice] = useState("65000");
  const [dcaFee, setDcaFee] = useState("0.4");
  const [agentInput, setAgentInput] = useState("");
  const [agentMessages, setAgentMessages] = useState([
    { role: "agent", text: "我是诸葛亮 AI Agent。可以问我如何创建钱包、草船收款、Sepolia 转账或做安全自检。" }
  ]);
  const [showMnemonic, setShowMnemonic] = useState(false);
  const [tab, setTab] = useState("receive");
  const [isBusy, setIsBusy] = useState(false);
  const [notice, setNotice] = useState("连接 MetaMask 后可在 Sepolia 测试网发起真实测试交易");
  const [activity, setActivity] = useState(defaultActivity);

  const isSepolia = chainId === SEPOLIA.chainId;
  const receiveAddress = account || wallet?.address || "连接钱包后生成测试网收款地址";
  const safetyScore = account && isSepolia ? 94 : account ? 76 : 68;
  const dca = useMemo(() => {
    const budget = Number(dcaBudget);
    const price = Number(btcPrice);
    const feeRate = Number(dcaFee) / 100;
    const periods = dcaFrequency === "daily" ? 365 : dcaFrequency === "monthly" ? 12 : 52;
    const netBudget = Number.isFinite(budget) ? budget * Math.max(0, 1 - feeRate) : 0;
    const btcAmount = Number.isFinite(price) && price > 0 ? netBudget / price : 0;
    return {
      btcAmount,
      yearlyCost: Number.isFinite(budget) ? budget * periods : 0,
      periods,
      label: dcaFrequency === "daily" ? "每日" : dcaFrequency === "monthly" ? "每月" : "每周"
    };
  }, [btcPrice, dcaBudget, dcaFee, dcaFrequency]);

  const aiMessage = useMemo(() => {
    if (!account) return "先连测试网钱包，再让草船收款。页面不托管私钥，真实签名交给浏览器钱包完成。";
    if (!isSepolia) return "当前不是 Sepolia。请先切换测试网，避免把演示交易发到错误网络。";
    if (tab === "send") return "我会先检查地址、金额和余额；点击转账后由 MetaMask 弹窗签名。";
    return "草船已横在 Sepolia 江面：复制地址即可收测试 ETH，到账后刷新余额。";
  }, [account, isSepolia, tab]);

  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccounts = (accounts) => {
      const nextAccount = accounts?.[0] ?? "";
      setAccount(nextAccount);
      if (nextAccount) setRecipient(nextAccount);
    };
    const handleChain = (nextChainId) => setChainId(nextChainId);

    window.ethereum.on?.("accountsChanged", handleAccounts);
    window.ethereum.on?.("chainChanged", handleChain);

    return () => {
      window.ethereum.removeListener?.("accountsChanged", handleAccounts);
      window.ethereum.removeListener?.("chainChanged", handleChain);
    };
  }, []);

  async function refreshConnectedState(address = account) {
    if (!address) return;
    const [nextChainId, nextBalance] = await Promise.all([
      getCurrentChainId(),
      getSepoliaBalance(address)
    ]);
    setChainId(nextChainId ?? "");
    setBalance(nextBalance);
  }

  async function handleConnect() {
    try {
      setIsBusy(true);
      const nextAccount = await connectInjectedWallet();
      setAccount(nextAccount);
      setRecipient(nextAccount);
      await refreshConnectedState(nextAccount);
      setNotice("测试网钱包已连接");
    } catch (error) {
      setNotice(error.message || "连接钱包失败");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSwitchNetwork() {
    try {
      setIsBusy(true);
      await ensureSepoliaNetwork();
      await refreshConnectedState();
      setNotice("已切换到 Sepolia 测试网");
    } catch (error) {
      setNotice(error.message || "切换网络失败");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleRefreshBalance() {
    try {
      setIsBusy(true);
      await refreshConnectedState();
      setNotice("余额已刷新");
    } catch (error) {
      setNotice(error.message || "刷新余额失败");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleCreateWallet(event) {
    event.preventDefault();
    const nextWallet = await createWallet({ name: walletName });
    setWallet(nextWallet);
    setShowMnemonic(false);
    setNotice(`${nextWallet.name} 已创建为本地测试档案，真实测试网签名仍由 MetaMask 完成`);
  }

  function handleRevealMnemonic() {
    if (!wallet?.mnemonic) {
      setNotice("请先创建本地测试档案");
      return;
    }

    const confirmed = window.confirm("仅显示测试助记词。真实助记词不要截图、不要复制到 AI、不要发给任何人。继续显示吗？");
    if (!confirmed) return;
    setShowMnemonic(true);
    setNotice("测试助记词已显示，请勿把真实助记词输入任何网页或 AI");
  }

  async function copyMnemonic() {
    if (!wallet?.mnemonic) {
      setNotice("请先创建本地测试档案");
      return;
    }
    await navigator.clipboard.writeText(wallet.mnemonic);
    setNotice("测试助记词已复制。真实钱包请优先离线手写备份，不要复制到联网工具");
  }

  function handleAgentSubmit(event) {
    event.preventDefault();
    const prompt = agentInput.trim();
    if (!prompt) return;

    const response = askZhugeAgent({ prompt, account, isSepolia, balance });
    setAgentMessages((messages) => [
      ...messages,
      { role: "user", text: containsSensitiveSecret(prompt) ? "[已拦截敏感内容]" : prompt },
      { role: "agent", text: response }
    ]);
    setAgentInput("");
    setNotice(containsSensitiveSecret(prompt) ? "已拦截疑似助记词或私钥输入" : "诸葛亮 Agent 已回复");
  }

  async function handleTransfer(event) {
    event.preventDefault();
    const result = validateTransfer({ from: account, to: recipient, amount, balance });
    if (!result.ok) {
      setNotice(result.message);
      return;
    }
    if (!isSepolia) {
      setNotice("请先切换到 Sepolia 测试网");
      return;
    }

    try {
      setIsBusy(true);
      setNotice("请在钱包弹窗中确认 Sepolia 测试交易");
      const txHash = await sendSepoliaTransaction({ from: account, to: recipient, amount });
      setActivity((items) => [
        {
          type: "send",
          title: memo || "Sepolia 测试转账",
          amount: `-${result.amount} ETH`,
          time: "刚刚",
          status: "已广播",
          url: getExplorerTxUrl(txHash)
        },
        ...items
      ]);
      await refreshConnectedState();
      setNotice(`交易已广播：${maskAddress(txHash)}`);
    } catch (error) {
      setNotice(error.message || "交易被取消或发送失败");
    } finally {
      setIsBusy(false);
    }
  }

  async function copyAddress() {
    if (!receiveAddress.startsWith("0x")) {
      setNotice("请先连接钱包或创建测试档案");
      return;
    }

    await navigator.clipboard.writeText(receiveAddress);
    setNotice("收款地址已复制");
  }

  function addReceiveActivity() {
    if (!account) {
      setNotice("请先连接钱包，收款地址才是真实 Sepolia 地址");
      return;
    }

    setActivity((items) => [
      {
        type: "receive",
        title: "草船收款地址",
        amount: maskAddress(account),
        time: "刚刚",
        status: "等待入账"
      },
      ...items
    ]);
    setNotice("收款地址已加入活动流，可去水龙头领取 Sepolia ETH 后刷新余额");
  }

  return (
    <main className="app-shell">
      <section className="hero-section">
        <div className="hero-copy">
          <div className="brand-mark">
            <span><WalletCards size={18} /></span>
            Token UI Wallet
          </div>
          <h1>Sepolia 草船测试钱包</h1>
          <p>
            连接浏览器钱包后可在 Sepolia 测试网收款和转账。页面只做地址、金额、
            网络和余额校验，私钥与签名始终留在 MetaMask / 兼容钱包内。
          </p>
          <div className="hero-actions">
            <button className="primary-action" onClick={handleConnect} disabled={isBusy}>
              <Link2 size={18} /> {account ? "钱包已连接" : "连接测试网钱包"}
            </button>
            <button className="secondary-action" onClick={handleSwitchNetwork} disabled={isBusy}>
              <ShieldCheck size={18} /> 切换 Sepolia
            </button>
          </div>
        </div>
        <div className="hero-visual">
          <img src={heroArt} alt="草船收款与诸葛亮 AI 代理" />
          <div className="floating-agent">
            <Bot size={18} />
            <span>诸葛亮 AI Agent 在线</span>
          </div>
        </div>
      </section>

      <section className="workspace-grid">
        <aside className="wallet-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">Testnet Wallet</span>
              <h2>钱包状态</h2>
            </div>
            <KeyRound size={22} />
          </div>

          <form onSubmit={handleCreateWallet} className="form-stack">
            <label>
              本地测试档案
              <input value={walletName} onChange={(event) => setWalletName(event.target.value)} />
            </label>
            <button className="secondary-action full-width" type="submit">
              <Plus size={18} /> 创建本地测试档案
            </button>
          </form>

          <div className="wallet-card">
            <div className="card-topline">
              <span>{isSepolia ? "Sepolia 已就绪" : "等待 Sepolia"}</span>
              <ShieldCheck size={18} />
            </div>
            <strong>{account ? "MetaMask Account" : wallet?.name ?? "等待连接"}</strong>
            <p>{maskAddress(account || wallet?.address)}</p>
            <div className="balance-row">
              <span>测试余额</span>
              <b>{account ? `${balance} ETH` : "--"}</b>
            </div>
          </div>

          <div className="mnemonic-box">
            <div className="mnemonic-head">
              <strong>助记词形式</strong>
              <span>测试用途</span>
            </div>
            <p className={showMnemonic ? "mnemonic-words" : "mnemonic-words hidden"}>
              {wallet?.mnemonic ?? "创建本地测试档案后生成 12 词助记词形式"}
            </p>
            <div className="button-row compact">
              <button className="secondary-action" type="button" onClick={handleRevealMnemonic}>
                显示
              </button>
              <button className="secondary-action" type="button" onClick={copyMnemonic}>
                <Copy size={16} /> 复制测试词
              </button>
            </div>
          </div>

          <div className="network-card">
            <span className={isSepolia ? "status-dot ready" : "status-dot"} />
            <div>
              <strong>{SEPOLIA.chainName}</strong>
              <small>Chain ID: {chainId || "未连接"}</small>
            </div>
            <button className="icon-action" onClick={handleRefreshBalance} disabled={!account || isBusy} title="刷新余额">
              <RefreshCw size={16} />
            </button>
          </div>
        </aside>

        <section className="action-panel">
          <div className="tabbar" aria-label="钱包操作">
            <button className={tab === "receive" ? "active" : ""} onClick={() => setTab("receive")}>
              <ArrowDownToLine size={16} /> 收款
            </button>
            <button className={tab === "send" ? "active" : ""} onClick={() => setTab("send")}>
              <ArrowUpRight size={16} /> 转账
            </button>
          </div>

          {tab === "receive" ? (
            <div className="receive-layout">
              <div className="qr-card" aria-label="收款二维码占位">
                <QrCode size={92} />
                <span>SEPOLIA</span>
              </div>
              <div className="receive-copy">
                <span className="eyebrow">Straw Boat Receive</span>
                <h2>草船收款台</h2>
                <p>{receiveAddress}</p>
                <div className="button-row">
                  <button className="secondary-action" onClick={copyAddress}>
                    <Copy size={16} /> 复制地址
                  </button>
                  <button className="primary-action" onClick={addReceiveActivity}>
                    <Sparkles size={16} /> 标记收款
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form className="transfer-form" onSubmit={handleTransfer}>
              <label>
                Sepolia 收款地址
                <input value={recipient} onChange={(event) => setRecipient(event.target.value)} />
              </label>
              <div className="split-fields">
                <label>
                  测试 ETH 金额
                  <input value={amount} onChange={(event) => setAmount(event.target.value)} />
                </label>
                <label>
                  备注
                  <input value={memo} onChange={(event) => setMemo(event.target.value)} />
                </label>
              </div>
              <button className="primary-action full-width" type="submit" disabled={isBusy}>
                <ArrowUpRight size={18} /> 发起 Sepolia 转账
              </button>
            </form>
          )}

          <div className="dca-tool">
            <div className="dca-title">
              <span><Bitcoin size={18} /></span>
              <div>
                <span className="eyebrow">BTC DCA</span>
                <h2>BTC 定投工具</h2>
              </div>
            </div>
            <div className="dca-fields">
              <label>
                每期预算 USD
                <input value={dcaBudget} onChange={(event) => setDcaBudget(event.target.value)} />
              </label>
              <label>
                周期
                <select value={dcaFrequency} onChange={(event) => setDcaFrequency(event.target.value)}>
                  <option value="daily">每日</option>
                  <option value="weekly">每周</option>
                  <option value="monthly">每月</option>
                </select>
              </label>
              <label>
                BTC 价格 USD
                <input value={btcPrice} onChange={(event) => setBtcPrice(event.target.value)} />
              </label>
              <label>
                费用 %
                <input value={dcaFee} onChange={(event) => setDcaFee(event.target.value)} />
              </label>
            </div>
            <div className="dca-result">
              <span>{dca.label}预计买入</span>
              <b>{dca.btcAmount.toFixed(8)} BTC</b>
              <small>年计划投入约 ${dca.yearlyCost.toLocaleString()}，仅作策略测算，不自动下单。</small>
            </div>
          </div>
        </section>

        <aside className="agent-panel">
          <div className="agent-orb">
            <Bot size={28} />
          </div>
          <span className="eyebrow">Zhuge AI Agent</span>
          <h2>孔明风控</h2>
          <p>{aiMessage}</p>
          <div className="risk-meter">
            <span>安全评分</span>
            <b>{safetyScore}</b>
            <div>
              <i style={{ width: `${safetyScore}%` }} />
            </div>
          </div>
          <div className="notice">
            <CheckCircle2 size={18} />
            <span>{notice}</span>
          </div>
          <form className="agent-chat" onSubmit={handleAgentSubmit}>
            <div className="chat-log">
              {agentMessages.slice(-5).map((message, index) => (
                <p className={message.role} key={`${message.role}-${index}`}>{message.text}</p>
              ))}
            </div>
            <label>
              对话输入
              <div className="chat-input-row">
                <input
                  value={agentInput}
                  onChange={(event) => setAgentInput(event.target.value)}
                  placeholder="例如：帮我检查这笔转账安全吗"
                />
                <button className="icon-action" type="submit" title="发送">
                  <Send size={16} />
                </button>
              </div>
            </label>
          </form>
        </aside>
      </section>

      <section className="activity-section">
        <div className="section-title">
          <span className="eyebrow">Activity</span>
          <h2>测试网过程可见</h2>
        </div>
        <div className="activity-list">
          {activity.map((item, index) => (
            <article className="activity-item" key={`${item.title}-${index}`}>
              <span className={item.type}>
                {item.type === "receive" ? <ArrowDownToLine size={18} /> : <ArrowUpRight size={18} />}
              </span>
              <div>
                <strong>{item.title}</strong>
                <small>{item.time} · {item.status}</small>
              </div>
              {item.url ? (
                <a href={item.url} target="_blank" rel="noreferrer">
                  <ExternalLink size={16} /> 查看
                </a>
              ) : (
                <b>{item.amount}</b>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="materials-section">
        <div className="section-title">
          <span className="eyebrow">Official Materials</span>
          <h2>已对齐官方材料</h2>
        </div>
        <div className="material-list">
          <a href="https://github.com/consenlabs/token-core-monorepo" target="_blank" rel="noreferrer">
            Token Core / tcx-wasm
          </a>
          <a href="https://github.com/consenlabs/token-ui" target="_blank" rel="noreferrer">
            Token UI
          </a>
          <a href="https://github.com/consenlabs/token-core-monorepo" target="_blank" rel="noreferrer">
            Security Skill 安全自检
          </a>
          <a href="https://10th.token.im/#prizes" target="_blank" rel="noreferrer">
            CLI Demo / 活动要求
          </a>
        </div>
      </section>
    </main>
  );
}

export default App;
