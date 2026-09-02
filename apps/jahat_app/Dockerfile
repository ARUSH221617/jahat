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
WORKDIR /app
COPY apps/jahat_app ./apps/jahat_app
WORKDIR /app/apps/jahat_app
RUN flutter config --enable-web && \
    flutter pub get && \
    flutter build web --release

# Target 3: final image
FROM local-builder AS runner
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
