import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import db from './db.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

/* -------------------------------------------------------------------------- */
/* Generic Controller Builder                                                 */
/* -------------------------------------------------------------------------- */
const createCrudRoutes = (tableName, primaryKey, fields) => {
  const router = express.Router();

  // GET ALL
  router.get('/', async (req, res, next) => {
    try {
      const [rows] = await db.query(`SELECT * FROM ${tableName} ORDER BY created_at DESC`);
      res.json(rows);
    } catch (err) {
      next(err);
    }
  });

  // GET BY ID
  router.get('/:id', async (req, res, next) => {
    try {
      const [rows] = await db.query(`SELECT * FROM ${tableName} WHERE ${primaryKey} = ?`, [req.params.id]);
      if (!rows.length) return res.status(404).json({ error: 'Record not found' });
      res.json(rows[0]);
    } catch (err) {
      next(err);
    }
  });

  // POST (Insert)
  router.post('/', async (req, res, next) => {
    try {
      const payload = {};
      fields.forEach(f => { payload[f] = req.body[f] !== undefined ? req.body[f] : null; });
      
      const cols = Object.keys(payload);
      const values = Object.values(payload);
      const placeholders = cols.map(() => '?').join(', ');

      const query = `INSERT INTO ${tableName} (${cols.join(', ')}) VALUES (${placeholders})`;
      await db.query(query, values);
      res.status(201).json({ message: 'Record created successfully', id: payload[primaryKey] });
    } catch (err) {
      next(err);
    }
  });

  // PUT (Update)
  router.put('/:id', async (req, res, next) => {
    try {
      const updateData = {};
      fields.filter(f => f !== primaryKey).forEach(f => {
        if (req.body[f] !== undefined) updateData[f] = req.body[f];
      });

      const cols = Object.keys(updateData);
      if (!cols.length) return res.status(400).json({ error: 'No fields provided to update' });

      const setClause = cols.map(c => `${c} = ?`).join(', ');
      const values = [...Object.values(updateData), req.params.id];

      const [result] = await db.query(`UPDATE ${tableName} SET ${setClause} WHERE ${primaryKey} = ?`, values);
      if (!result.affectedRows) return res.status(404).json({ error: 'Record not found' });

      res.json({ message: 'Record updated successfully' });
    } catch (err) {
      next(err);
    }
  });

  // DELETE
  router.delete('/:id', async (req, res, next) => {
    try {
      const [result] = await db.query(`DELETE FROM ${tableName} WHERE ${primaryKey} = ?`, [req.params.id]);
      if (!result.affectedRows) return res.status(404).json({ error: 'Record not found' });
      res.json({ message: 'Record deleted successfully' });
    } catch (err) {
      next(err);
    }
  });

  return router;
};

/* -------------------------------------------------------------------------- */
/* Dashboard Aggregate Stats Route                                            */
/* -------------------------------------------------------------------------- */
app.get('/stats', async (req, res, next) => {
  try {
    const [[{ students }]] = await db.query('SELECT COUNT(*) as students FROM students');
    const [[{ rooms }]] = await db.query('SELECT COUNT(*) as rooms FROM rooms');
    res.json({ students, rooms });
  } catch (err) {
    next(err);
  }
});

/* -------------------------------------------------------------------------- */
/* Entity Route Registration                                                  */
/* -------------------------------------------------------------------------- */
app.use('/blocks', createCrudRoutes('blocks', 'Block_ID', ['Block_ID', 'Block_Name', 'Warden_Name']));
app.use('/rooms', createCrudRoutes('rooms', 'Room_ID', ['Room_ID', 'Block_ID', 'Floor', 'Capacity']));
app.use('/students', createCrudRoutes('students', 'Registration_Number', ['Registration_Number', 'Name', 'Department', 'Year', 'Phone', 'Email', 'Room_ID', 'Password']));
app.use('/visitors', createCrudRoutes('visitors', 'Visitor_ID', ['Visitor_ID', 'Name', 'Phone', 'Registration_Number', 'In_Time', 'Out_Time', 'Purpose']));
app.use('/appliances', createCrudRoutes('appliances', 'Appliance_ID', ['Appliance_ID', 'Room_ID', 'Type', 'Power_Rating', 'Status']));
app.use('/usage', createCrudRoutes('electricity_usage', 'Usage_ID', ['Usage_ID', 'Appliance_ID', 'Units_Used', 'Usage_Date']));
app.use('/bills', createCrudRoutes('bills', 'Bill_ID', ['Bill_ID', 'Registration_Number', 'Month', 'Total_Amount']));
app.use('/payments', createCrudRoutes('payments', 'Payment_ID', ['Payment_ID', 'Bill_ID', 'Amount', 'Payment_Date', 'Payment_Mode']));
app.use('/complaints', createCrudRoutes('complaints', 'Complaint_ID', ['Complaint_ID', 'Registration_Number', 'Category', 'Priority', 'Status', 'Complaint_Date', 'Issue']));
app.use('/staff', createCrudRoutes('staff', 'Staff_ID', ['Staff_ID', 'Name', 'Role', 'Phone', 'Shift']));
app.use('/alerts', createCrudRoutes('alerts', 'Alert_ID', ['Alert_ID', 'Room_ID', 'Alert_Type', 'Status', 'Alert_Date', 'Message']));
app.use('/leaves', createCrudRoutes('leaves', 'Leave_ID', ['Leave_ID', 'Registration_Number', 'From_Date', 'To_Date', 'Status', 'Reason']));

// Serve Frontend Home
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Centralized Error Middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

// Start Server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});