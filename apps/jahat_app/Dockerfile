# Target 1: runner (uses local Flutter build from host)
FROM nginx:alpine AS local-builder
WORKDIR /app
COPY apps/jahat_app/nginx.conf /etc/nginx/conf.d/default.conf
# Copy local build output if present, empty directory fallback
COPY apps/jahat_app /tmp/src
RUN mkdir -p /usr/share/nginx/html && \
    if [ -d "/tmp/src/build/web" ]; then \
      cp -r /tmp/src/build/web/* /usr/share/nginx/html/; \
    fi && rm -rf /tmp/src

# Target 2: full docker builder (downloads Flutter SDK)
FROM ghcr.io/cirruslabs/flutter:stable AS docker-builder
WORKDIR /app/apps/jahat_app

# 1. Copy pubspec dependencies first for layer caching
COPY apps/jahat_app/pubspec.yaml apps/jahat_app/pubspec.lock* ./

# 2. Cache Flutter pub package downloads
RUN --mount=type=cache,target=/root/.pub-cache \
    flutter config --enable-web && \
    flutter pub get

# 3. Copy source code and build
COPY apps/jahat_app ./
RUN --mount=type=cache,target=/root/.pub-cache \
    flutter build web --release

# Target 3: final image
FROM nginx:alpine AS runner
WORKDIR /usr/share/nginx/html
COPY apps/jahat_app/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=docker-builder /app/apps/jahat_app/build/web /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
