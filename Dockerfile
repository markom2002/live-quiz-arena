FROM node:22-bookworm-slim AS frontend
WORKDIR /src/FE
COPY FE/package.json FE/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY FE/ ./
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:8.0 AS backend
WORKDIR /src
COPY BE/BE.csproj BE/
RUN dotnet restore BE/BE.csproj
COPY BE/ BE/
RUN dotnet publish BE/BE.csproj -c Release --no-restore -o /publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app/BE
COPY --from=backend /publish/ ./
COPY --from=frontend /src/FE/build/ /app/FE/build/
ENV ASPNETCORE_ENVIRONMENT=Production \
    ASPNETCORE_URLS=http://0.0.0.0:8080 \
    Arena__PublicMode=true \
    Arena__Port=8080 \
    Arena__DataPath=/data
RUN mkdir -p /data
EXPOSE 8080
ENTRYPOINT ["dotnet", "BE.dll"]
