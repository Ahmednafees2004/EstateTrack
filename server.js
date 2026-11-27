const express = require('express');
const crypto = require('crypto');
const path = require('path');
const mysql = require('mysql2');
const session = require('express-session');
const app = express();

// A session secret must be supplied through the environment before the server starts.
const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) {
  console.error('SESSION_SECRET is required. The server was not started.');
  process.exit(1);
}

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));

// Configure server-side sessions. Only the session ID is stored in the browser cookie.
app.use(session({
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true, // Prevent browser JavaScript from reading the session cookie.
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' // Production must use HTTPS.
  }
}));

const conn = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: process.env.ROOTPASS,
  database: process.env.DB_NAME || 'estatetrack',
  port: 3306
});

conn.connect(err => {
  if (err) console.error('Could not connect to MySQL:', err);
  else console.log('Database connection established');
});

const hashPassword = (password, salt) => crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
const privateDirectory = path.join(__dirname, 'private');

// Require a valid login before protected pages or account data can be accessed.
function requireAuth(req, res, next) {
  if (!req.session.userId) {
    if (req.path.startsWith('/api/')) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    return res.redirect('/login.html');
  }
  next();
}

// Prevent browsers from showing protected information after the user logs out.
function preventProtectedPageCache(req, res, next) {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
}

const propertyTypes = ['Single-Family', 'Multi-Family', 'Condo', 'Townhouse', 'Other'];
const occupancyStatuses = ['Occupied', 'Vacant', 'Under Renovation'];

// Validate and prepare property form data before it is sent to MySQL.
function validatePropertyInput(body) {
  const propertyName = String(body.property_name || '').trim();
  const address = String(body.address || '').trim();
  const propertyType = String(body.property_type || '').trim();
  const occupancyStatus = String(body.occupancy_status || '').trim();
  const purchasePriceText = String(body.purchase_price ?? '').trim();
  const currentValueText = String(body.current_value ?? '').trim();
  const monthlyRentText = String(body.monthly_rent ?? '').trim();
  const monthlyExpensesText = String(body.monthly_expenses ?? '').trim();

  if (!propertyName || !address || !propertyType || !occupancyStatus ||
      !purchasePriceText || !currentValueText || !monthlyRentText || !monthlyExpensesText) {
    return { error: 'Please complete every property field.' };
  }

  if (propertyName.length > 100 || address.length > 255) {
    return { error: 'The property name or address is too long.' };
  }

  if (!propertyTypes.includes(propertyType) || !occupancyStatuses.includes(occupancyStatus)) {
    return { error: 'Please select a valid property type and occupancy status.' };
  }

  const purchasePrice = Number(purchasePriceText);
  const currentValue = Number(currentValueText);
  const monthlyRent = Number(monthlyRentText);
  const monthlyExpenses = Number(monthlyExpensesText);
  const financialValues = [purchasePrice, currentValue, monthlyRent, monthlyExpenses];

  if (financialValues.some(value => !Number.isFinite(value) || value < 0)) {
    return { error: 'Financial values must be valid numbers that are zero or greater.' };
  }

  if (purchasePrice > 9999999999.99 || currentValue > 9999999999.99 ||
      monthlyRent > 99999999.99 || monthlyExpenses > 99999999.99) {
    return { error: 'One or more financial values are too large.' };
  }

  return {
    property: {
      propertyName,
      address,
      propertyType,
      purchasePrice,
      currentValue,
      monthlyRent,
      monthlyExpenses,
      occupancyStatus
    }
  };
}

// Property IDs must be positive whole numbers before they are used in a query.
function getPropertyId(value) {
  const propertyId = Number(value);
  return Number.isInteger(propertyId) && propertyId > 0 ? propertyId : null;
}

app.post('/register', (req, res) => {
  const username = String(req.body.username || '').trim();
  const email = String(req.body.email || '').trim();
  const password = String(req.body.password || '');

  if (!username || !email || !password) {
    return res.redirect('/register.html?error=missing');
  }
  if (username.length > 50 || email.length > 100 || !email.includes('@')) {
    return res.redirect('/register.html?error=invalid');
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPassword(password, salt);
  conn.query('INSERT INTO users (username, email, password, salt) VALUES (?, ?, ?, ?)',
    [username, email, hash, salt], err => {
      if (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          return res.redirect('/register.html?error=duplicate');
        }
        console.error(err);
        return res.redirect('/register.html?error=unavailable');
      }
      res.redirect('/register.html?success=registered');
    });
});

app.post('/login', (req, res) => {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');

  if (!username || !password) {
    return res.redirect('/login.html?error=credentials');
  }

  conn.query('SELECT id, username, password, salt FROM users WHERE username = ?', [username], (err, rows) => {
    if (err) {
      console.error(err);
      return res.redirect('/login.html?error=unavailable');
    }
    if (!rows.length) {
      return res.redirect('/login.html?error=credentials');
    }
    const candidate = Buffer.from(hashPassword(password, rows[0].salt), 'hex');
    const stored = Buffer.from(rows[0].password, 'hex');
    if (candidate.length !== stored.length || !crypto.timingSafeEqual(candidate, stored)) {
      return res.redirect('/login.html?error=credentials');
    }
    // Replace any old session ID before storing the authenticated user.
    req.session.regenerate(regenerateErr => {
      if (regenerateErr) {
        console.error(regenerateErr);
        return res.status(500).send('Could not start your session. <a href="login.html">Try again</a>');
      }

      req.session.userId = rows[0].id;
      req.session.username = rows[0].username;
      req.session.save(saveErr => {
        if (saveErr) {
          console.error(saveErr);
          return res.status(500).send('Could not start your session. <a href="login.html">Try again</a>');
        }
        res.redirect('/dashboard');
      });
    });
  });
});

// Serve protected HTML from outside the public static directory.
app.get('/dashboard', requireAuth, preventProtectedPageCache, (req, res) => {
  res.sendFile(path.join(privateDirectory, 'dashboard.html'));
});

app.get('/profile', requireAuth, preventProtectedPageCache, (req, res) => {
  res.sendFile(path.join(privateDirectory, 'profile.html'));
});

app.get('/financials', requireAuth, preventProtectedPageCache, (req, res) => {
  res.sendFile(path.join(privateDirectory, 'financials.html'));
});

app.get('/properties', requireAuth, preventProtectedPageCache, (req, res) => {
  res.sendFile(path.join(privateDirectory, 'properties.html'));
});

app.get('/properties/add', requireAuth, preventProtectedPageCache, (req, res) => {
  res.sendFile(path.join(privateDirectory, 'add-property.html'));
});

app.get('/properties/edit', requireAuth, preventProtectedPageCache, (req, res) => {
  res.sendFile(path.join(privateDirectory, 'edit-property.html'));
});

// Return only the account details needed by the protected pages.
app.get('/api/user', requireAuth, preventProtectedPageCache, (req, res) => {
  conn.query('SELECT username, email FROM users WHERE id = ?', [req.session.userId], (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Account information is unavailable' });
    }
    if (!rows.length) {
      return res.status(404).json({ error: 'Account not found' });
    }
    res.json({ username: rows[0].username, email: rows[0].email });
  });
});

// List only the properties that belong to the authenticated user.
app.get('/api/properties', requireAuth, preventProtectedPageCache, (req, res) => {
  const sql = `SELECT id, property_name, address, property_type, purchase_price,
    current_value, monthly_rent, monthly_expenses, occupancy_status, created_at
    FROM properties WHERE user_id = ? ORDER BY created_at DESC, id DESC`;

  conn.query(sql, [req.session.userId], (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Properties could not be loaded.' });
    }
    res.json(rows);
  });
});

// Create a property for the authenticated user. The frontend never supplies user_id.
app.post('/api/properties', requireAuth, preventProtectedPageCache, (req, res) => {
  const result = validatePropertyInput(req.body);
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  const property = result.property;
  const sql = `INSERT INTO properties
    (user_id, property_name, address, property_type, purchase_price, current_value,
    monthly_rent, monthly_expenses, occupancy_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
  const values = [
    req.session.userId,
    property.propertyName,
    property.address,
    property.propertyType,
    property.purchasePrice,
    property.currentValue,
    property.monthlyRent,
    property.monthlyExpenses,
    property.occupancyStatus
  ];

  conn.query(sql, values, (err, insertResult) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'The property could not be saved.' });
    }
    res.status(201).json({ id: insertResult.insertId, message: 'Property created' });
  });
});

// Retrieve one property only when it belongs to the authenticated user.
app.get('/api/properties/:id', requireAuth, preventProtectedPageCache, (req, res) => {
  const propertyId = getPropertyId(req.params.id);
  if (!propertyId) {
    return res.status(400).json({ error: 'Invalid property ID.' });
  }

  const sql = `SELECT id, property_name, address, property_type, purchase_price,
    current_value, monthly_rent, monthly_expenses, occupancy_status, created_at
    FROM properties WHERE id = ? AND user_id = ?`;
  conn.query(sql, [propertyId, req.session.userId], (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'The property could not be loaded.' });
    }
    if (!rows.length) {
      return res.status(404).json({ error: 'Property not found.' });
    }
    res.json(rows[0]);
  });
});

// Update one property while checking both its ID and owner in the SQL query.
app.put('/api/properties/:id', requireAuth, preventProtectedPageCache, (req, res) => {
  const propertyId = getPropertyId(req.params.id);
  if (!propertyId) {
    return res.status(400).json({ error: 'Invalid property ID.' });
  }

  const result = validatePropertyInput(req.body);
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  const property = result.property;
  const sql = `UPDATE properties SET property_name = ?, address = ?, property_type = ?,
    purchase_price = ?, current_value = ?, monthly_rent = ?, monthly_expenses = ?,
    occupancy_status = ? WHERE id = ? AND user_id = ?`;
  const values = [
    property.propertyName,
    property.address,
    property.propertyType,
    property.purchasePrice,
    property.currentValue,
    property.monthlyRent,
    property.monthlyExpenses,
    property.occupancyStatus,
    propertyId,
    req.session.userId
  ];

  conn.query(sql, values, (err, updateResult) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'The property could not be updated.' });
    }
    if (!updateResult.affectedRows) {
      return res.status(404).json({ error: 'Property not found.' });
    }
    res.json({ message: 'Property updated' });
  });
});

// Delete one property only when it belongs to the authenticated user.
app.delete('/api/properties/:id', requireAuth, preventProtectedPageCache, (req, res) => {
  const propertyId = getPropertyId(req.params.id);
  if (!propertyId) {
    return res.status(400).json({ error: 'Invalid property ID.' });
  }

  conn.query('DELETE FROM properties WHERE id = ? AND user_id = ?',
    [propertyId, req.session.userId], (err, deleteResult) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: 'The property could not be deleted.' });
      }
      if (!deleteResult.affectedRows) {
        return res.status(404).json({ error: 'Property not found.' });
      }
      res.json({ message: 'Property deleted' });
    });
});

// Logout uses POST because it changes the user's authenticated state.
app.post('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      console.error(err);
      return res.status(500).send('There was an error logging out. <a href="/dashboard">Try again</a>');
    }

    res.clearCookie('connect.sid', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production'
    });
    res.redirect('/');
  });
});

app.listen(3000, () => console.log('Server running at http://localhost:3000/'));
