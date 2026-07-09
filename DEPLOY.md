# 上线部署手册（面向国内用户 · 香港 VPS）

目标：把 AI 壁纸工坊部署到公网，国内可直连，**无需 ICP 备案**，今天就能上线。

## 为什么选香港 VPS 而不是 Vercel

- Vercel 的 `*.vercel.app` 域名在大陆常被墙、加载慢，图片/视频体验差。
- 香港/新加坡 VPS 国内可直连、延迟可接受，且境外主机免备案。
- 后面接虎皮椒 / 易支付也不需要备案（支付页会跳转到聚合方域名）。
- 本项目的每 IP 每日限额用的是**单进程内存计数**，在单台 VPS 上完全够用；
  只有上多实例 / serverless 时才需要换 Redis。

推荐机型：腾讯云轻量应用服务器（香港）/ 阿里云轻量（香港）/ 搬瓦工，2 核 2G 起步。

---

## 准备工作（你来做，约 10 分钟）

1. 买一台香港 VPS，系统选 **Ubuntu 22.04**。
2. 买一个域名（可选但强烈建议，方便配 HTTPS）。DNS 里加一条 A 记录指向 VPS 公网 IP。
3. 准备好你的 **Agnes API Key**（https://platform.agnes-ai.com 免费获取）。

---

## 方式一：Docker 部署（推荐，最省心）

SSH 登录 VPS 后：

```bash
# 1. 装 docker（Ubuntu）
curl -fsSL https://get.docker.com | sh

# 2. 拉代码（把 URL 换成你自己的 git 仓库；没有就用 scp 把项目传上去）
git clone <你的仓库地址> agnes-wallpaper
cd agnes-wallpaper

# 3. 构建镜像
docker build -t agnes-wallpaper .

# 4. 启动（AGNES_API_KEY 就是平台代付的那把 Key）
docker run -d --name agnes \
  --restart unless-stopped \
  -p 3000:3000 \
  -e AGNES_API_KEY=你的AgnesKey \
  agnes-wallpaper
```

访问 `http://VPS公网IP:3000` 应能看到页面，且配置弹窗提示"本站已托管 Key"。

更新版本：`git pull && docker build -t agnes-wallpaper . && docker rm -f agnes && docker run ...`（同上）。

---

## 方式二：PM2 部署（不想用 docker）

```bash
# 1. 装 Node 20 + pm2
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm i -g pm2

# 2. 拉代码并构建
git clone <你的仓库地址> agnes-wallpaper
cd agnes-wallpaper
npm ci
npm run build

# 3. 用 standalone 产物启动（环境变量在命令前注入）
AGNES_API_KEY=你的AgnesKey PORT=3000 pm2 start .next/standalone/server.js --name agnes

# 4. 设为开机自启
pm2 save && pm2 startup
```

---

## 配 HTTPS + 域名（强烈建议，支付通道基本都要求 https）

用 nginx 反代 + Let's Encrypt 免费证书：

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

`/etc/nginx/sites-available/agnes`：

```nginx
server {
    listen 80;
    server_name 你的域名.com;

    # 生成的图片是 base64 内联，请求体可能较大，放宽上限
    client_max_body_size 20m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        # 图生视频轮询 / 高清出图较慢，加大超时
        proxy_read_timeout 320s;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/agnes /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d 你的域名.com     # 自动签发并配置 https
```

> ⚠️ 反代后限额按真实访客 IP 生效——代码已从 `X-Forwarded-For` 取 IP，
> 上面 nginx 配置已带这个头，无需额外改动。

---

## 上线后自检清单

- [ ] 公网访问首页正常，弹窗显示"✅ 本站已托管 Key"
- [ ] 不填任何 Key，直接输入描述 → 能出图（走平台额度）
- [ ] 连续出图超过每日额度 → 返回"今日免费额度已用完"提示（说明限流生效）
- [ ] `https://你的域名` 绿锁正常
- [ ] 手机浏览器打开体验正常（主力场景是手机壁纸）

---

## 下一步（从"能用"到"能收钱"）

上线跑通后，按此顺序补齐（技术部分我可以继续帮你写代码）：

1. 登录（NextAuth，微信/GitHub/邮箱）
2. 积分账本（此时内存计数要换成数据库，如 Postgres）
3. 支付（虎皮椒 / 易支付，回调加积分）—— 商户账号需你注册
4. 公共作品画廊做 SEO 拉自然流量
