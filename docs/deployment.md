# Despliegue

## Local (Docker Compose)

```bash
cp .env.example .env
docker compose up -d postgres redis   # infraestructura
pnpm install
pnpm db:migrate && pnpm db:seed       # esquema + datos de demostración
pnpm dev                              # api :4000 · web :3000 · swagger :4000/docs
```

`docker compose --profile full up` levanta también API y web containerizados.

## Producción

- **Imágenes**: Dockerfiles multi-stage (`apps/api/Dockerfile`, `apps/web/Dockerfile`),
  usuario no-root, `NODE_ENV=production`, output standalone en Next.
- **Kubernetes** (`infra/k8s/`): Deployments con probes liveness/readiness, HPA por CPU,
  Secrets para credenciales, Service + Ingress con TLS. El API escala horizontalmente
  (advisory locks protegen el matching multi-réplica; Socket.IO usa el adaptador Redis).
- **Migraciones**: job `prisma migrate deploy` previo al rollout (initContainer o paso de CD).

## Equivalencias por nube

| Componente | AWS | GCP | Azure |
|------------|-----|-----|-------|
| Kubernetes | EKS | GKE | AKS |
| Postgres | RDS/Aurora | Cloud SQL | Flexible Server |
| Redis | ElastiCache | Memorystore | Azure Cache |
| Objetos | S3 | GCS (API S3) | Blob (+ gateway S3) |
| Secretos | Secrets Manager | Secret Manager | Key Vault |
| CDN | CloudFront | Cloud CDN | Front Door |

La aplicación sólo consume `DATABASE_URL`, `REDIS_URL` y credenciales S3-compatibles —
ninguna dependencia propietaria de nube.

## CI/CD (GitHub Actions)

`ci.yml`: install → lint → typecheck → test (con Postgres y Redis de servicio) → build.
Ramas protegidas: merge sólo con CI verde.

## Runbook DR

1. Postgres: restaurar snapshot + replay WAL (RPO ≤ 5 min).
2. Desplegar API: los libros de órdenes se rehidratan solos desde las órdenes abiertas.
3. Verificar invariante contable (`Σ ledger = balances`) con el script de reconciliación
   (`apps/api/scripts` — query documentada en database.md).
4. Redis es efímero: sólo caché y presencia WS; no requiere restauración.
