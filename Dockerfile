# ============================================================
# PowerGym — Dockerfile
# Proyecto Supabase: ivajgfwulmshgkrydnkf
# ============================================================
# Build:  docker build -t powergym .
# Run:    docker run -p 8080:80 powergym
# ============================================================

FROM nginx:alpine

LABEL maintainer="PowerGym"
LABEL description="Sistema SaaS Gimnasio — Frontend estático"

# Eliminar config nginx por defecto
RUN rm /etc/nginx/conf.d/default.conf

# Copiar configuración nginx personalizada
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copiar archivos web al directorio de nginx
COPY . /usr/share/nginx/html/

# Permisos correctos
RUN chmod -R 755 /usr/share/nginx/html \
    && chown -R nginx:nginx /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- http://localhost/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
