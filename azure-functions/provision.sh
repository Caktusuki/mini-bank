#!/usr/bin/env bash
# =============================================================================
# provision.sh — Provision real Azure resources for VaultLite Azure migration.
#
# Prerequisites:
#   - Azure CLI installed and logged in (`az login`)
#   - Active Azure subscription (`az account show`)
#
# Usage:
#   chmod +x provision.sh
#   ./provision.sh <resource-group> <location> <function-app-name>
#
# Example:
#   ./provision.sh rg-vaultlite eastus vaultlite-func-app
# =============================================================================
set -euo pipefail

if [[ $# -lt 3 ]]; then
  echo "Usage: $0 <resource-group> <location> <function-app-name>"
  echo "Example: $0 rg-vaultlite eastus vaultlite-func-app"
  exit 1
fi

RESOURCE_GROUP="$1"
LOCATION="$2"
FUNCTION_APP_NAME="$3"
COSMOS_ACCOUNT_NAME="${FUNCTION_APP_NAME}-cosmos"
STORAGE_ACCOUNT_NAME="${FUNCTION_APP_NAME}storage"
DATABASE_NAME="vaultlite"
CONTAINER_NAME="kyc-id-proofs"

echo "============================================================"
echo "VaultLite Azure Provisioning"
echo "============================================================"
echo "Resource Group:   $RESOURCE_GROUP"
echo "Location:         $LOCATION"
echo "Function App:     $FUNCTION_APP_NAME"
echo "Cosmos Account:   $COSMOS_ACCOUNT_NAME"
echo "Storage Account:  $STORAGE_ACCOUNT_NAME"
echo "============================================================"

# -----------------------------------------------------------------------------
# 0. Pre-flight: confirm logged in and subscription set
# -----------------------------------------------------------------------------
echo "[0/8] Verifying Azure login and subscription..."
az account show >/dev/null 2>&1 || {
  echo "ERROR: Not logged into Azure. Run 'az login' first."
  exit 1
}
SUBSCRIPTION_ID=$(az account show --query id -o tsv)
echo "   Subscription: $SUBSCRIPTION_ID"

# -----------------------------------------------------------------------------
# 1. Create resource group
# -----------------------------------------------------------------------------
echo "[1/8] Creating resource group $RESOURCE_GROUP..."
az group create \
  --name "$RESOURCE_GROUP" \
  --location "$LOCATION" \
  --output none
echo "   OK"

# -----------------------------------------------------------------------------
# 2. Create Cosmos DB account (SQL API)
# -----------------------------------------------------------------------------
echo "[2/8] Creating Cosmos DB account $COSMOS_ACCOUNT_NAME..."
az cosmosdb create \
  --name "$COSMOS_ACCOUNT_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --locations regionName="$LOCATION" \
  --default-consistency-level Session \
  --capabilities EnableSQL \
  --output none
echo "   OK"

# Get Cosmos primary key
COSMOS_KEY=$(az cosmosdb keys list \
  --name "$COSMOS_ACCOUNT_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --type keys \
  --query primaryMasterKey -o tsv)
COSMOS_ENDPOINT="https://${COSMOS_ACCOUNT_NAME}.documents.azure.com:443/"
echo "   Endpoint: $COSMOS_ENDPOINT"

# -----------------------------------------------------------------------------
# 3. Create Cosmos DB database and containers
# -----------------------------------------------------------------------------
echo "[3/8] Creating Cosmos DB database and containers..."
az cosmosdb sql database create \
  --account-name "$COSMOS_ACCOUNT_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --name "$DATABASE_NAME" \
  --output none

# users: id=mobile, partitionKey=/mobile
az cosmosdb sql container create \
  --account-name "$COSMOS_ACCOUNT_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --database-name "$DATABASE_NAME" \
  --name users \
  --partition-key-path "/mobile" \
  --throughput 400 \
  --output none

# accounts: id=accountNumber, partitionKey=/mobile
az cosmosdb sql container create \
  --account-name "$COSMOS_ACCOUNT_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --database-name "$DATABASE_NAME" \
  --name accounts \
  --partition-key-path "/mobile" \
  --throughput 400 \
  --output none

# transactions: id=txnId, partitionKey=/accountId
az cosmosdb sql container create \
  --account-name "$COSMOS_ACCOUNT_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --database-name "$DATABASE_NAME" \
  --name transactions \
  --partition-key-path "/accountId" \
  --throughput 400 \
  --output none
echo "   OK (users, accounts, transactions)"

# -----------------------------------------------------------------------------
# 4. Create Storage account
# -----------------------------------------------------------------------------
echo "[4/8] Creating Storage account $STORAGE_ACCOUNT_NAME..."
az storage account create \
  --name "$STORAGE_ACCOUNT_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --location "$LOCATION" \
  --sku Standard_LRS \
  --kind StorageV2 \
  --output none

STORAGE_CONNECTION_STRING=$(az storage account show-connection-string \
  --name "$STORAGE_ACCOUNT_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --query connectionString -o tsv)
echo "   OK"

# -----------------------------------------------------------------------------
# 5. Create private Blob container for KYC uploads
# -----------------------------------------------------------------------------
echo "[5/8] Creating private Blob container '$CONTAINER_NAME'..."
az storage container create \
  --name "$CONTAINER_NAME" \
  --account-name "$STORAGE_ACCOUNT_NAME" \
  --auth-mode key \
  --public-access off \
  --output none
echo "   OK (private container, accessed via SAS)"

# -----------------------------------------------------------------------------
# 6. Create Function App (Node.js v18)
# -----------------------------------------------------------------------------
echo "[6/8] Creating Function App $FUNCTION_APP_NAME..."
az functionapp create \
  --name "$FUNCTION_APP_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --location "$LOCATION" \
  --storage-account "$STORAGE_ACCOUNT_NAME" \
  --os-type Linux \
  --runtime node \
  --runtime-version 18 \
  --functions-version 4 \
  --output none
echo "   OK"

# -----------------------------------------------------------------------------
# 7. Configure Function App settings
# -----------------------------------------------------------------------------
echo "[7/8] Configuring Function App application settings..."
AUTH_SECRET=$(openssl rand -hex 32 2>/dev/null || head -c 32 /dev/urandom | base64 | tr -dc 'a-zA-Z0-9' | head -c 32)

az functionapp config appsettings set \
  --name "$FUNCTION_APP_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --settings \
    COSMOS_DB_ENDPOINT="$COSMOS_ENDPOINT" \
    COSMOS_DB_KEY="$COSMOS_KEY" \
    COSMOS_DB_DATABASE="$DATABASE_NAME" \
    AZURE_STORAGE_CONNECTION_STRING="$STORAGE_CONNECTION_STRING" \
    AZURE_STORAGE_CONTAINER_NAME="$CONTAINER_NAME" \
    AUTH_SECRET="$AUTH_SECRET" \
    FUNCTIONS_WORKER_RUNTIME="node" \
    FUNCTIONS_WORKER_RUNTIME_VERSION="~18" \
  --output none
echo "   OK"

# -----------------------------------------------------------------------------
# 8. Deploy code
# -----------------------------------------------------------------------------
echo "[8/8] Deploying Function App code from ./azure-functions..."
az functionapp deploy \
  --name "$FUNCTION_APP_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --src-path "./azure-functions" \
  --build remote \
  --output none
echo "   OK"

# -----------------------------------------------------------------------------
# Done — print summary
# -----------------------------------------------------------------------------
echo ""
echo "============================================================"
echo "Provisioning complete!"
echo "============================================================"
echo "Function App URL: https://${FUNCTION_APP_NAME}.azurewebsites.net"
echo ""
echo "Application settings configured:"
echo "  COSMOS_DB_ENDPOINT      = $COSMOS_ENDPOINT"
echo "  COSMOS_DB_DATABASE      = $DATABASE_NAME"
echo "  AZURE_STORAGE_CONTAINER = $CONTAINER_NAME (private)"
echo "  AUTH_SECRET             = $AUTH_SECRET"
echo ""
echo "Next steps:"
echo "  1. Copy the Connection String from the Storage account into"
echo "     azure-functions/local.settings.json if developing locally."
echo "  2. Point the Next.js frontend API base URL at:"
echo "     https://${FUNCTION_APP_NAME}.azurewebsites.net/api"
echo "  3. Run real verification: Cosmos query, Blob SAS upload, JWT login."
echo "============================================================"
