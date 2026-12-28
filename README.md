# NBU Link · 宁大跨界广场

面向宁波大学竞赛与创业团队的跨专业组队及指导老师智能匹配平台。

## 本地开发

```bash
npm install
npm run dev
```

访问 `http://localhost:3000`。本地开发默认启用演示模式（账号 `nbu_demo_wechat` / 密码 `nbu2026`）。

## 阿里云 2核2G Ubuntu 一键部署（Docker）

1. **配置 2G Swap（防止 2G 内存机器编译时 OOM）**
   ```bash
   sudo fallocate -l 2G /swapfile
   sudo chmod 600 /swapfile
   sudo mkswap /swapfile
   sudo swapon /swapfile
   echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
   ```

2. **配置生产环境变量**
   ```bash
   cp .env.example .env
   # 编辑 .env，将 DATA_ENCRYPTION_KEY 替换为 32 位以上随机密钥
   ```

3. **启动容器（数据持久化在 `./data` 目录）**
   ```bash
   docker compose up -d --build
   ```

4. **配置 Nginx + HTTPS**
   参考 [deploy/nginx.conf.example](deploy/nginx.conf.example) 配置域名与 SSL 证书，并将 `.env` 中的 `COOKIE_SECURE=true` 保持开启。

## 核心安全与并发特性
- 密码采用 `scrypt` 随机加盐哈希 + `timingSafeEqual` 校验；会话为 `HttpOnly` 随机 Token Cookie；登录支持连续失败账号锁定。
- 用户注册联系方式、帖子隐私微信号/QQ 及群二维码路径均使用 **AES-256-GCM** 静态加密落库，仅在双方审核通过后由服务端解密返回。
- 队长上传的真实群二维码图片与宣传海报分目录存储，上传者归属入库校验且删除前做严格 `path.resolve` 目录边界检查。
- 宁大官网师资采用服务端 **24 小时自动定时刷新 + 全局 Single-Flight 并发合并锁**（可选运维接口需配置强随机 `SYNC_CRON_SECRET`）；全站写接口内置 IP 级限流保护（优先读取反向代理 `X-Real-IP` / `X-Forwarded-For` 最右段）。
- 支持队长手动招满关闭/删除卡片，以及用户举报（满 3 人独立举报自动触发保护性锁定关闭）。
