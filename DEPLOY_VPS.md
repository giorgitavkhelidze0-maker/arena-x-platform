# Arena X VPS Deploy

ეს ფაილი არის Arena X საიტის VPS-ზე გადასატანად. CS2 server files რჩება შენს PC-ზე.

## რას ვტვირთავთ VPS-ზე

VPS-ზე მიდის:

- `index.html`
- `styles.css`
- `script.js`
- `server.js`
- `package.json`
- `package-lock.json`
- `data/`
- `.env` ახალი VPS პარამეტრებით
- `Caddyfile.vps`

VPS-ზე არ მიდის:

- `cs2-ds/`
- `steamcmd/`
- `node_modules/`
- `_downloads/`
- `_inspect_*/`
- ლოკალური log ფაილები

## VPS-ზე საჭირო პროგრამები

Ubuntu VPS-ზე:

```bash
sudo apt update
sudo apt install -y nodejs npm caddy unzip
sudo npm install -g pm2
```

Node.js უნდა იყოს 20 ან უფრო ახალი.

## ფაილების ატვირთვა

ლოკალურად გაუშვი:

```powershell
.\scripts\make-vps-package.ps1
```

აიტვირთება არქივი:

```text
dist\arena-x-vps.zip
```

VPS-ზე გახსენი:

```bash
mkdir -p /var/www/arena-x
cd /var/www/arena-x
unzip arena-x-vps.zip
npm ci --omit=dev
```

## VPS .env

VPS-ზე შექმენი `.env`:

```env
PORT=3000
PUBLIC_BASE_URL=https://xarena.online
PRIMARY_DOMAIN_URL=https://xarena.online
SESSION_SECRET=change-this-long-random-secret
STEAM_API_KEY=your-steam-api-key
CS2_START_COMMAND=
```

`CS2_START_COMMAND` VPS-ზე ჯერ ცარიელი დარჩეს, რადგან CS2 სერვერები PC-ზე რჩება.

## გაშვება

```bash
pm2 start server.js --name arena-x
pm2 save
pm2 startup
```

## Caddy

```bash
sudo cp Caddyfile.vps /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

## DNS

Namecheap-ში `xarena.online` უნდა მიუთითებდეს VPS-ის public IP-ზე:

```text
A @   -> VPS_IP
A www -> VPS_IP
```

## მნიშვნელოვანი

საიტი VPS-ზე იმუშავებს მაშინაც, როცა შენი PC გამორთულია.

CS2 სერვერების რეალურად შექმნა იმუშავებს მხოლოდ მაშინ, როცა PC ჩართულია და შემდეგ დავამატებთ PC agent-ს, რომელიც VPS-დან მიიღებს server start ბრძანებას.
