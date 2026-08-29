# Build stage using Flutter SDK
FROM ghcr.io/cirruslabs/flutter:stable AS builder

WORKDIR /app

# Copy Flutter app source
COPY apps/jahat_app ./apps/jahat_app

WORKDIR /app/apps/jahat_app

# Enable web and fetch dependencies
RUN flutter config --enable-web
RUN flutter pub get

# Build web release
RUN flutter build web --release

# Production stage using Nginx alpine
FROM nginx:alpine AS runner

COPY --from=builder /app/apps/jahat_app/build/web /usr/share/nginx/html

# Custom nginx configuration for SPA routing & caching
COPY apps/jahat_app/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
