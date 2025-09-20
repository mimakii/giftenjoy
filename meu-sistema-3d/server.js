// server.js
const express = require('express');
const session = require('express-session');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Configurações
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Credenciais e parâmetros
const USER = process.env.ADMIN_USER || 'mimaki';
const PASS = process.env.ADMIN_PASS || '2467';
const PRICE_PER_KG = process.env.PRICE_PER_KG ? Number(process.env.PRICE_PER_KG) : 100;
const SALE_MARGIN = process.env.SALE_MARGIN ? Number(process.env.SALE_MARGIN) : 1.5;

// DB simples (JSON)
const DB_FILE = path.join(__dirname, 'database.json');
let pedidos = [];
if (fs.existsSync(DB_FILE)) {
  try {
    pedidos = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) || [];
  } catch (e) {
    pedidos = [];
  }
}
function saveDB() {
  fs.writeFileSync(DB_FILE, JSON.stringify(pedidos, null, 2));
}

// Sessões (não ideal para produção)
app.use(session({
  secret: process.env.SESSION_SECRET || 'trocalonga',
  resave: false,
  saveUninitialized: false
}));

// Middleware para login
function requireLogin(req, res, next) {
  if (req.session && req.session.user) return next();
  return res.redirect('/');
}

/* ROTAS */

// Login
app.get('/', (req, res) => {
  if (req.session && req.session.user) return res.redirect('/menu');
  res.render('login', { error: null });
});

app.post('/login', (req, res) => {
  const { user, pass } = req.body;
  if (user === USER && pass === PASS) {
    req.session.user = user;
    return res.redirect('/menu');
  }
  res.render('login', { error: 'Usuário ou senha inválidos' });
});

// Menu
app.get('/menu', requireLogin, (req, res) => {
  res.render('menu', { user: req.session.user });
});

// CALCULAR PREÇOS
app.get('/calcular', requireLogin, (req, res) => {
  res.render('calcular', { resultado: null });
});

app.post('/calcular', requireLogin, (req, res) => {
  const { cliente, produto, gramas, quantidade } = req.body;
  const g = Number(gramas) || 0;
  const q = Number(quantidade) || 1;
  const custo = (g * q / 1000) * PRICE_PER_KG;
  const venda = custo * SALE_MARGIN;

  res.render('calcular', {
    resultado: {
      cliente, produto, gramas: g, quantidade: q,
      custo: custo.toFixed(2),
      venda: venda.toFixed(2)
    }
  });
});

// PEDIDOS
// Página de pedidos
app.get('/pedidos', requireLogin, (req, res) => {
  res.render('pedidos', { pedidos });
});

// Adicionar pedido -> sempre recarrega /pedidos
app.post('/pedidos', requireLogin, (req, res) => {
  const { cliente, produto, quantidade } = req.body;
  const novo = {
    id: Date.now(),
    cliente,
    produto,
    quantidade: Number(quantidade) || 1,
    status: 'pendente',
    criadoEm: new Date().toISOString()
  };
  pedidos.push(novo);
  saveDB();
  res.redirect('/pedidos'); // recarrega página
});

// Finalizar/Reabrir pedido -> sempre recarrega /pedidos
app.post('/check/:id', requireLogin, (req, res) => {
  const id = Number(req.params.id);
  const idx = pedidos.findIndex(p => p.id === id);
  if (idx > -1) {
    pedidos[idx].status = pedidos[idx].status === 'pendente' ? 'finalizado' : 'pendente';
    saveDB();
  }
  res.redirect('/pedidos'); // recarrega página
});

// Logout
app.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

// Inicia servidor
app.listen(PORT, () => console.log(`Rodando: http://localhost:${PORT}`));
