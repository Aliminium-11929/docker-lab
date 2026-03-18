# Movie Watchlist — Lab 008 Part 8

A REST API for managing a movie watchlist, built with Node.js + Express + MySQL.
Containerized with Docker, deployed to AWS Swarm across 3 EC2 nodes.

---

## API Endpoints

| Method | Endpoint             | Description                        |
|--------|----------------------|------------------------------------|
| GET    | /api/health          | Health check (returns container hostname) |
| GET    | /api/movies          | List all movies                    |
| GET    | /api/movies?status=watched | Filter by status             |
| GET    | /api/movies/:id      | Get a single movie                 |
| POST   | /api/movies          | Add a movie                        |
| PUT    | /api/movies/:id      | Update a movie (title, status, rating, etc.) |
| DELETE | /api/movies/:id      | Delete a movie                     |
| GET    | /api/stats           | Watchlist stats summary            |

### Movie status values: `want_to_watch` | `watching` | `watched`

---

## STEP 1 — Run Locally with Docker Compose

```bash
# Start everything (API + MySQL)
docker compose up -d

# Check status
docker compose ps

# View logs
docker compose logs -f

# Test endpoints
curl http://localhost:3000/api/health
curl http://localhost:3000/api/movies
curl http://localhost:3000/api/stats

# Add a movie
curl -X POST http://localhost:3000/api/movies \
  -H "Content-Type: application/json" \
  -d '{"title": "Dune", "genre": "Sci-Fi", "year": 2021, "rating": 8.0, "status": "watched"}'

# Update a movie (mark as watched)
curl -X PUT http://localhost:3000/api/movies/5 \
  -H "Content-Type: application/json" \
  -d '{"status": "watched", "rating": 9.1}'

# Delete a movie
curl -X DELETE http://localhost:3000/api/movies/5

# Stop everything
docker compose down
```

---

## STEP 2 — Build and Push to ECR

```bash
# Create ECR repository
aws ecr create-repository --repository-name movie-watchlist --region YOUR_REGION

# Authenticate Docker with ECR
aws ecr get-login-password --region YOUR_REGION | \
  docker login --username AWS --password-stdin \
  YOUR_ACCOUNT_ID.dkr.ecr.YOUR_REGION.amazonaws.com

# Build the image
docker build -t movie-watchlist:v1 .

# Tag for ECR
docker tag movie-watchlist:v1 \
  YOUR_ACCOUNT_ID.dkr.ecr.YOUR_REGION.amazonaws.com/movie-watchlist:v1

# Push to ECR
docker push \
  YOUR_ACCOUNT_ID.dkr.ecr.YOUR_REGION.amazonaws.com/movie-watchlist:v1
```

---

## STEP 3 — Prepare the Swarm Compose File

Edit docker-compose.swarm.yml and replace:
- `YOUR_ACCOUNT_ID` → your AWS account ID (get it with: aws sts get-caller-identity)
- `YOUR_REGION` → your region (e.g. eu-north-1)

---

## STEP 4 — ECR Login on All 3 Nodes

SSH into each node and run:

```bash
aws ecr get-login-password --region YOUR_REGION | \
  docker login --username AWS --password-stdin \
  YOUR_ACCOUNT_ID.dkr.ecr.YOUR_REGION.amazonaws.com
```

Do this on: swarm-manager, swarm-worker-1, swarm-worker-2

---

## STEP 5 — Copy Files to Manager & Deploy

```bash
# From your local machine (PowerShell), copy files to manager
scp -i your-key.pem docker-compose.swarm.yml ec2-user@MANAGER_IP:~/
scp -i your-key.pem database/init.sql ec2-user@MANAGER_IP:~/

# SSH into manager
ssh -i your-key.pem ec2-user@MANAGER_IP

# Deploy the stack
docker stack deploy --with-registry-auth -c docker-compose.swarm.yml movies

# Check services
docker service ls

# Check replica placement across nodes
docker service ps movies_api
```

---

## STEP 6 — Test Load Balancing

Hit all 3 node IPs — all should respond. The `container` field in /api/health rotates
between the 3 replica hostnames, proving load balancing is working.

```bash
curl http://MANAGER_IP:3000/api/health
curl http://WORKER_1_IP:3000/api/health
curl http://WORKER_2_IP:3000/api/health

# Also test the actual API from any node
curl http://MANAGER_IP:3000/api/movies
curl http://MANAGER_IP:3000/api/stats
```

---

## STEP 7 — Scaling & Rolling Updates

```bash
# Scale up to 5 replicas
docker service scale movies_api=5
docker service ps movies_api

# Scale back down to 3
docker service scale movies_api=3

# Push a new image version (after code changes):
docker build -t movie-watchlist:v2 .
docker tag movie-watchlist:v2 YOUR_ACCOUNT_ID.dkr.ecr.YOUR_REGION.amazonaws.com/movie-watchlist:v2
docker push YOUR_ACCOUNT_ID.dkr.ecr.YOUR_REGION.amazonaws.com/movie-watchlist:v2

# Rolling update (one container at a time, 10s delay = zero downtime)
docker service update \
  --image YOUR_ACCOUNT_ID.dkr.ecr.YOUR_REGION.amazonaws.com/movie-watchlist:v2 \
  movies_api

# Watch the update happen live
docker service ps movies_api
```

---

## STEP 8 — Clean Up

```bash
# Remove the stack
docker stack rm movies

# Leave swarm (run on workers first, then manager)
docker swarm leave              # on each worker
docker swarm leave --force      # on manager

# Terminate your 3 EC2 instances from AWS Console or CLI
# Delete ECR repository
aws ecr delete-repository --repository-name movie-watchlist --force --region YOUR_REGION
```

---

## Project Structure

```
movie-watchlist/
├── src/
│   └── server.js           # Express API (6 endpoints + health + stats)
├── database/
│   └── init.sql            # DB schema + seed data
├── Dockerfile              # Container build instructions
├── docker-compose.yml      # Local development (builds image)
├── docker-compose.swarm.yml # Swarm deployment (pulls from ECR)
├── .env                    # Local secrets (never commit)
├── .env.example            # Template for others
├── .gitignore
└── README.md
```
