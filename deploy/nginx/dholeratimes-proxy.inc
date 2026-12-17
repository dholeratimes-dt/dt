# Include inside EACH existing Dholera Times server block (HTTP port 80 and
# HTTPS port 443, both www and apex). Keep the existing listen, server_name,
# certificates, ACME challenge locations and other security settings.
# Remove any server-level host/HTTPS `return 301 ...` or rewrite first;
# server-level returns run before this location and would retain the extra hop.
# Deploy the updated Next.js application before enabling this include.
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Real-IP $remote_addr;
}
