
const CONSTRAINT_MESSAGES = {
  chk_rooms_floor: 'Floor must be zero or greater.',
  chk_rooms_capacity: 'Room capacity must be between 1 and 10.',
  chk_students_email: 'Please enter a valid email address.',
  chk_students_phone: 'Phone number must contain at least 10 characters.',
  chk_staff_phone: 'Staff phone number must contain at least 10 characters.',
  chk_visitors_time: 'Out time cannot be earlier than in time.',
  chk_appliances_power: 'Power rating must be greater than zero.',
  chk_usage_units: 'Units used cannot be negative.',
  chk_bills_amount: 'Bill amount cannot be negative.',
  chk_payments_amount: 'Payment amount must be greater than zero.',
  chk_leaves_dates: 'Leave end date cannot be before start date.',

  uq_appliance_usage_date: 'Usage for this appliance and date already exists.',
  uq_student_bill_period: 'A bill already exists for this student and month.',
  Block_Name: 'This block name already exists.',
  Email: 'This email is already registered.',
  Phone: 'This phone number is already registered.',
  PRIMARY: 'A record with this ID already exists.',

  fk_rooms_block: 'Selected block does not exist or is still in use.',
  fk_students_room: 'Selected room does not exist.',
  fk_visitors_student: 'Referenced student does not exist.',
  fk_appliances_room: 'Selected room does not exist.',
  fk_usage_appliance: 'Selected appliance does not exist or is still in use.',
  fk_bills_student: 'Student does not exist or has attached bills.',
  fk_payments_bill: 'Bill does not exist or has attached payments.',
  fk_complaints_student: 'Referenced student does not exist.',
  fk_alerts_room: 'Selected room does not exist.',
  fk_leaves_student: 'Referenced student does not exist.'
};

export function handleDatabaseError(err) {
  const message = err.sqlMessage || err.message || '';

  // Custom trigger errors
  if (err.errno === 1644) {
    if (message.includes('Room capacity is full')) {
      return {
        status: 400,
        code: 'ROOM_CAPACITY_EXCEEDED',
        message: 'Room capacity exceeded. This room is full.'
      };
    }

    if (message.includes('Room does not exist')) {
      return {
        status: 400,
        code: 'INVALID_ROOM',
        message: 'The selected room does not exist.'
      };
    }
  }

  // Duplicate values
  if (err.errno === 1062) {
    const friendlyMessage = Object.entries(CONSTRAINT_MESSAGES)
      .find(([key]) => message.includes(key))?.[1];

    return {
      status: 409,
      code: 'DUPLICATE_ENTRY',
      message: friendlyMessage || 'This record or unique value already exists.'
    };
  }

  // CHECK constraint violations
  if (err.errno === 3819) {
    const friendlyMessage = Object.entries(CONSTRAINT_MESSAGES)
      .find(([key]) => message.includes(key))?.[1];

    return {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: friendlyMessage || 'Database validation failed.'
    };
  }

  // Foreign key violations
  if (err.errno === 1452 || err.errno === 1451) {
    const friendlyMessage = Object.entries(CONSTRAINT_MESSAGES)
      .find(([key]) => message.includes(key))?.[1];

    return {
      status: err.errno === 1451 ? 409 : 400,
      code: err.errno === 1451 ? 'DELETE_RESTRICTED' : 'INVALID_REFERENCE',
      message: friendlyMessage || 'Related database record is missing or in use.'
    };
  }

  // Required fields
  if (err.errno === 1048) {
    const field = message.match(/Column '(.+?)' cannot be null/)?.[1];

    return {
      status: 400,
      code: 'MISSING_FIELD',
      message: `${field || 'Required field'} cannot be empty.`
    };
  }

  // Invalid data types and ENUM values
  if ([1265, 1366, 1292, 1406].includes(err.errno)) {
    return {
      status: 400,
      code: 'INVALID_VALUE',
      message: 'Invalid or oversized value provided.'
    };
  }

  console.error('Unhandled database error:', err);

  return {
    status: 500,
    code: 'SERVER_ERROR',
    message: 'An unexpected database error occurred.'
  };
}
