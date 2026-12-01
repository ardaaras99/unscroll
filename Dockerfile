FROM oven/bun:1.3
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY src ./src
COPY tsconfig.json ./
ENV HOST=0.0.0.0 PORT=4545 DATA_DIR=/data NO_OPEN=1
VOLUME /data
EXPOSE 4545
CMD ["bun", "src/index.tsx"]
