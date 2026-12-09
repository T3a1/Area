# syntax=docker/dockerfile:1

FROM node:24-alpine AS build
WORKDIR /app
COPY . .
RUN npm ci && npm run build

FROM caddy:2-alpine
COPY --from=build /app/dist /srv/web
COPY <<"EOF" /etc/caddy/Caddyfile
:8081 {
	handle /client.apk {
		root * /srv/apk
		file_server
	}
	handle_path /api/* {
		reverse_proxy server:8080
	}
	handle /about.json {
		reverse_proxy server:8080
	}
	handle {
		root * /srv/web
		try_files {path} /index.html
		file_server
	}
}
EOF
