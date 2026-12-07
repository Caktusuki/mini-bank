import { app } from "@azure/functions";
import { authLogin } from "./auth-login/index.js";
import { authRegister } from "./auth-register/index.js";
import { authLogout } from "./auth-logout/index.js";
import { authMe } from "./auth-me/index.js";
import { accountsList } from "./accounts-list/index.js";
import { accountsCreate } from "./accounts-create/index.js";
import { accountsDetail } from "./accounts-detail/index.js";
import { transactionsList } from "./transactions-list/index.js";
import { transactionsCreate } from "./transactions-create/index.js";
import { uploadKyc } from "./upload-kyc/index.js";
import { adminOverview } from "./admin-overview/index.js";
import { health } from "./health/index.js";

app.http("authLogin", {
  route: "auth/login",
  methods: ["POST"],
  authLevel: "anonymous",
  handler: authLogin,
});

app.http("authRegister", {
  route: "auth/register",
  methods: ["POST"],
  authLevel: "anonymous",
  handler: authRegister,
});

app.http("authLogout", {
  route: "auth/logout",
  methods: ["POST"],
  authLevel: "anonymous",
  handler: authLogout,
});

app.http("authMe", {
  route: "auth/me",
  methods: ["GET"],
  authLevel: "anonymous",
  handler: authMe,
});

app.http("accounts", {
  route: "accounts",
  methods: ["GET", "POST"],
  authLevel: "anonymous",
  handler: (req) =>
    req.method.toUpperCase() === "POST" ? accountsCreate(req) : accountsList(req),
});

app.http("accountsDetail", {
  route: "accounts/{id}",
  methods: ["GET", "PATCH", "DELETE"],
  authLevel: "anonymous",
  handler: accountsDetail,
});

app.http("transactions", {
  route: "transactions",
  methods: ["GET", "POST"],
  authLevel: "anonymous",
  handler: (req) =>
    req.method.toUpperCase() === "POST"
      ? transactionsCreate(req)
      : transactionsList(req),
});

app.http("upload", {
  route: "upload",
  methods: ["POST"],
  authLevel: "anonymous",
  handler: uploadKyc,
});

app.http("adminOverview", {
  route: "admin/overview",
  methods: ["GET"],
  authLevel: "anonymous",
  handler: adminOverview,
});

app.http("health", {
  route: "health",
  methods: ["GET"],
  authLevel: "anonymous",
  handler: health,
});
