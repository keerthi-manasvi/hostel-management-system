
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import db from './db.js';
import { handleDatabaseError } from './utils/dbErrorHandler.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

// Generic CRUD controller
const createCrudRoutes = (tableName, primaryKey, fields) => {
  const router = express.Router();

  // GET ALL
  router.get('/', async (req, res, next) => {
    try {
      const [rows] = await db.query(
        `SELECT * FROM ${tableName} ORDER BY created_at DESC`
      );

      res.json(rows);
    } catch (err) {
      next(err);
    }
  });

  // GET BY ID
  router.get('/:id', async (req, res, next) => {
    try {
      const [rows] = await db.query(
        `SELECT * FROM ${tableName} WHERE ${primaryKey} = ?`,
        [req.params.id]
      );

      if (!rows.length) {
        return res.status(404).json({
          success: false,
          message: 'Record not found.'
        });
      }

      res.json(rows[0]);
    } catch (err) {
      next(err);
    }
  });

  // CREATE
  router.post('/', async (req, res, next) => {
    try {
      const payload = {};

      for (const field of fields) {
        if (req.body[field] !== undefined) {
          payload[field] = req.body[field];
        }
      }

      // Primary key validation
      const id = payload[primaryKey];

      if (id === undefined || id === null || !String(id).trim()) {
        return res.status(400).json({
          success: false,
          code: 'MISSING_ID',
          message: `${primaryKey} is required.`
        });
      }

      const columns = Object.keys(payload);
      const values = Object.values(payload);
      const placeholders = columns.map(() => '?').join(', ');

      const sql = `
        INSERT INTO ${tableName}
        (${columns.join(', ')})
        VALUES (${placeholders})
      `;

      const [result] = await db.query(sql, values);

      res.status(201).json({
        success: true,
        message: 'Record created successfully.',
        id: id
      });
    } catch (err) {
      next(err);
    }
  });

  // UPDATE
  router.put('/:id', async (req, res, next) => {
    try {
      const updateData = {};

      for (const field of fields) {
        if (
          field !== primaryKey &&
          req.body[field] !== undefined
        ) {
          updateData[field] = req.body[field];
        }
      }

      const columns = Object.keys(updateData);

      if (!columns.length) {
        return res.status(400).json({
          success: false,
          message: 'No fields provided to update.'
        });
      }

      const setClause = columns
        .map(column => `${column} = ?`)
        .join(', ');

      const values = [
        ...Object.values(updateData),
        req.params.id
      ];

      const [result] = await db.query(
        `UPDATE ${tableName} SET ${setClause} WHERE ${primaryKey} = ?`,
        values
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          success: false,
          message: 'Record not found.'
        });
      }

      res.json({
        success: true,
        message: 'Record updated successfully.'
      });
    } catch (err) {
      next(err);
    }
  });

  // DELETE
  router.delete('/:id', async (req, res, next) => {
    try {
      const [result] = await db.query(
        `DELETE FROM ${tableName} WHERE ${primaryKey} = ?`,
        [req.params.id]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          success: false,
          message: 'Record not found.'
        });
      }

      res.json({
        success: true,
        message: 'Record deleted successfully.'
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
};

// Dashboard statistics
app.get('/stats', async (req, res, next) => {
  try {
    const [[studentResult]] = await db.query(
      'SELECT COUNT(*) AS students FROM students'
    );

    const [[roomResult]] = await db.query(
      'SELECT COUNT(*) AS rooms FROM rooms'
    );

    res.json({
      students: studentResult.students,
      rooms: roomResult.rooms
    });
  } catch (err) {
    next(err);
  }
});

// CRUD routes
app.use('/blocks', createCrudRoutes(
  'blocks',
  'Block_ID',
  ['Block_ID', 'Block_Name', 'Warden_Name']
));

app.use('/rooms', createCrudRoutes(
  'rooms',
  'Room_ID',
  ['Room_ID', 'Block_ID', 'Floor', 'Capacity']
));

app.use('/students', createCrudRoutes(
  'students',
  'Registration_Number',
  ['Registration_Number', 'Name', 'Department', 'Year',
   'Phone', 'Email', 'Room_ID', 'Password']
));

app.use('/visitors', createCrudRoutes(
  'visitors',
  'Visitor_ID',
  ['Visitor_ID', 'Name', 'Phone', 'Registration_Number',
   'Visit_Date', 'In_Time', 'Out_Time', 'Purpose']
));

app.use('/appliances', createCrudRoutes(
  'appliances',
  'Appliance_ID',
  ['Appliance_ID', 'Room_ID', 'Type', 'Power_Rating', 'Status']
));

app.use('/usage', createCrudRoutes(
  'electricity_usage',
  'Usage_ID',
  ['Usage_ID', 'Appliance_ID', 'Units_Used', 'Usage_Date']
));

app.use('/bills', createCrudRoutes(
  'bills',
  'Bill_ID',
  ['Bill_ID', 'Registration_Number', 'Month',
   'Bill_Year', 'Total_Amount']
));

app.use('/payments', createCrudRoutes(
  'payments',
  'Payment_ID',
  ['Payment_ID', 'Bill_ID', 'Amount',
   'Payment_Date', 'Payment_Mode']
));

app.use('/complaints', createCrudRoutes(
  'complaints',
  'Complaint_ID',
  ['Complaint_ID', 'Registration_Number', 'Category',
   'Priority', 'Status', 'Complaint_Date', 'Issue']
));

app.use('/staff', createCrudRoutes(
  'staff',
  'Staff_ID',
  ['Staff_ID', 'Name', 'Role', 'Phone', 'Shift']
));

app.use('/alerts', createCrudRoutes(
  'alerts',
  'Alert_ID',
  ['Alert_ID', 'Room_ID', 'Alert_Type',
   'Status', 'Alert_Date', 'Message']
));

app.use('/leaves', createCrudRoutes(
  'leaves',
  'Leave_ID',
  ['Leave_ID', 'Registration_Number', 'From_Date',
   'To_Date', 'Status', 'Reason']
));

// Frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Central error handler
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const formatted = handleDatabaseError(err);

  res.status(formatted.status).json({
    success: false,
    code: formatted.code,
    message: formatted.message
  });
});

// Start server
app.listen(PORT, async () => {
  try {
    await db.query('SELECT 1');
    console.log('Database connected successfully.');
    console.log(`Server running on http://localhost:${PORT}`);
  } catch (err) {
    console.error('Database connection failed:', err.message);
  }
});
