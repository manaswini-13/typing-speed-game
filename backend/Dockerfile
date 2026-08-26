FROM node:20-alpine

# Install OpenSSL and libc dependencies required by Prisma engine
RUN apk add --no-cache openssl libc6-compat

WORKDIR /app

# Copy dependency files
COPY package*.json ./
COPY prisma ./prisma/

# Install dependencies
RUN npm install

# Copy remaining application source code
COPY . .

# Generate Prisma Client binaries for Alpine
RUN npx prisma generate

EXPOSE 4000

CMD ["npm", "run", "dev"]