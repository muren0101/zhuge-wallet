# Vercel 部署说明

## 推荐方式：网页导入

1. 打开 https://vercel.com/new
2. 选择当前项目所在的 Git 仓库，或上传项目目录。
3. Framework Preset 选择 `Other`。
4. Build Command 填：

```bash
echo static demo
```

5. Output Directory 填：

```bash
.
```

6. 点击 Deploy。

部署后访问根路径即可打开 `demo.html`。

## CLI 方式

如果本机已安装 Node.js：

```bash
npm i -g vercel
vercel login
vercel --prod
```

部署成功后，Vercel 会输出线上 HTTPS 地址。用装了 MetaMask 的浏览器打开该地址，就可以测试真实 Sepolia 钱包交互。
