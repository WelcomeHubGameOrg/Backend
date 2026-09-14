# ⚙️ Metropolia Welcoming Game - Backend API

Welcome to the backend repository for the **Metropolia Welcoming Game**. 
This project provides a robust RESTful API built with Node.js and Express, backed by a MariaDB relational database. It is designed to handle user progress, minigame tracking, and score processing for our WebGL Unity clients.

## 🛠 Tech Stack
* **Runtime:** Node.js
* **Framework:** Express.js
* **Database:** MariaDB (SQL)
* **Infrastructure:** Docker & Docker Compose
* **CI/CD:** GitHub Actions (Automated syntax & security audits)

---

## 🚀 Local Development Setup

We use Docker Compose to ensure a consistent development environment across all machines. You don't need to install MariaDB locally—Docker handles everything.

### Prerequisites
* [Node.js](https://nodejs.org/) installed (optional, but recommended for local IDE support).

### 1. Environment Variables
Before starting the servers, you must set up your local environment variables.
1. Create a file named `.env` in the root of this project (do not commit this file).
2. Add the following template and fill in your desired passwords:

```env
# Database Credentials
DB_ROOT_PASSWORD=your_secure_root_password
DB_NAME=welcoming_game
DB_USER=api_user
DB_PASSWORD=your_secure_api_password

# API Settings
PORT=3000
DB_HOST=db

```
3. Start environment using `docker-compose up -d --build`

### API Documentation
The API has support for swagger-ui, go to `http://url:port/api-docs` to use it. 
