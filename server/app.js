require("dotenv").config();

if (!process.env.JWT_SECRET || !String(process.env.JWT_SECRET).trim()) {
  console.error("FATAL: JWT_SECRET is required");
  process.exit(1);
}
if (!process.env.MONGO_URI || !String(process.env.MONGO_URI).trim()) {
  console.error("FATAL: MONGO_URI is required");
  process.exit(1);
}

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const morgan = require("morgan");
const http = require("http");

const blogRoutes = require("./routes/blogRoutes");
const contactRoutes = require("./routes/contactRoutes");
const userRoutes = require("./routes/userRoutes");
const policyRoutes = require("./routes/policyRoutes");
const contentRoutes = require("./routes/contentRoutes");
const loadRoutes = require("./routes/loadRoutes");
const supportRoutes = require("./routes/supportRoutes");
const uploadsProxy = require("./routes/s3Routes");
const s3Routes = require("./routes/s3Routes");

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI.trim();
const isProd = process.env.NODE_ENV === "production";

const corsRaw = process.env.CORS_ORIGIN;
let corsOrigin;
if (corsRaw && String(corsRaw).trim() !== "") {
  corsOrigin = String(corsRaw)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
} else {
  corsOrigin = isProd ? false : true;
}

app.use(cors({ origin: corsOrigin }));
app.use(express.json());
app.use(isProd ? morgan("combined") : morgan("dev"));
app.use("/uploads", express.static("uploads"));
app.use("/uploads/blogs", s3Routes);
app.use("/public", express.static("public"));
app.use("/uploads/blogs", uploadsProxy);

app.use("/auth", userRoutes);
app.use("/blogs", blogRoutes);
app.use("/help", supportRoutes);
app.use("/contact", contactRoutes);
app.use("/loads", loadRoutes);
app.use("/policies", policyRoutes);
app.use("/content", contentRoutes);

const { s3, BUCKET } = require("./utils/s3");
const { GetObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

app.get("/uploads/*", async (req, res) => {
  try {
    const Key = req.path.substring(1);
    const command = new GetObjectCommand({ Bucket: BUCKET, Key });
    const url = await getSignedUrl(s3, command, { expiresIn: 3600 });
    res.redirect(url);
  } catch (err) {
    res.status(404).send("File not found");
  }
});

mongoose
  .connect(MONGO_URI, {
    dbName: "Cierta",
    serverSelectionTimeoutMS: 15000,
  })
  .then(() => {
    server.listen(PORT, () => {});
  })
  .catch(() => {
    console.error("FATAL: MongoDB connection failed");
    process.exit(1);
  });
