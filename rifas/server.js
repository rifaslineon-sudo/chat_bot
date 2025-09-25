const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const { Pool } = require("pg");
const bcrypt = require("bcrypt");
const session = require("express-session");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

app.use(session({
  secret: 'miSecretoSuperSecreto',
  resave: false,
  saveUninitialized: false,
}));

// Pool PostgreSQL
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// Middleware de autenticación
function authMiddleware(req, res, next) {
  if (req.session.user) {
    next();
  } else {
    res.redirect("/login");
  }
}

// LOGIN
app.get("/login", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "login.html"));
});

app.post("/login", async (req, res) => {
  const { username, password } = req.body;

  try {
    const query = 'SELECT * FROM admins WHERE username = $1';
    const values = [username];
    const result = await pool.query(query, values);

    if (result.rows.length > 0) {
      const admin = result.rows[0];
      const match = await bcrypt.compare(password, admin.password);
      if (match) {
        req.session.user = admin.username;
        return res.redirect("/admin");
      }
    }

    res.send("<p>Usuario o contraseña incorrectos. <a href='/login'>Intentar de nuevo</a></p>");
  } catch (err) {
    console.error("Error en login:", err);
    res.status(500).send("Error en el servidor");
  }
});

// LOGOUT
app.post("/logout", (req, res) => {
  req.session.destroy(err => {
    if (err) {
      return res.send("Error al cerrar sesión");
    }
    res.redirect("/login");
  });
});

// PANEL ADMIN protegido
app.get("/admin", authMiddleware, (req, res) => {
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});

// =============================
// 🎯 SOCKET.IO
// =============================
io.on("connection", async (socket) => {
  console.log("Un cliente conectado");

  // 🔹 Al conectarse un cliente, enviamos el último ganador guardado
  try {
    const result = await pool.query(
      "CREATE TABLE IF NOT EXISTS ganadores (id SERIAL PRIMARY KEY, name TEXT NOT NULL, number TEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"
    );

    const lastWinner = await pool.query(
      "SELECT name, number FROM ganadores ORDER BY created_at DESC LIMIT 1"
    );

    if (lastWinner.rows.length > 0) {
      socket.emit("mostrarGanador", lastWinner.rows[0]);
    }
  } catch (err) {
    console.error("Error inicializando tabla/último ganador:", err);
  }

  // 🔹 Cuando el admin envía un ganador
  socket.on("nuevoGanador", async (data) => {
    console.log("Nuevo ganador:", data);

    try {
      await pool.query(
        "INSERT INTO ganadores (name, number) VALUES ($1, $2)",
        [data.name, data.number]
      );

      io.emit("mostrarGanador", data);
    } catch (err) {
      console.error("Error guardando ganador:", err);
    }
  });

  socket.on("disconnect", () => {
    console.log("Cliente desconectado");
  });
});

// Puerto (Render usa process.env.PORT)
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
  console.log(`Panel admin en: http://localhost:${PORT}/admin`);
});
