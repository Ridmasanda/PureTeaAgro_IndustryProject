const pool = require('../config/db');

function mapItem(row) {
  return {
    id: row.id,
    approvedAgrochemicalId: row.approved_agrochemical_id,
    chemicalType: row.chemical_type,
    productName: row.product_name,
    quantity: Number(row.quantity),
    unit: row.unit,
    expectedUsagePeriod: row.expected_usage_period,
    remarks: row.remarks ?? '',
  };
}

function mapOrder(row, items, userId) {
  return {
    id: row.id,
    status: row.status,
    remarks: row.remarks ?? '',
    submittedAt: row.submitted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    createdByName: row.created_by_name,
    canEdit: row.created_by === userId,
    items,
  };
}

function mapStock(row) {
  return {
    id: row.id,
    approvedAgrochemicalId: row.approved_agrochemical_id,
    chemicalType: row.chemical_type,
    productName: row.product_name,
    quantity: Number(row.quantity),
    unit: row.unit,
  };
}

function mapDistribution(row) {
  return {
    id: row.id,
    date: row.distribution_date,
    activity: row.activity,
    productName: row.product_name,
    quantity: Number(row.quantity),
    unit: row.unit,
    fieldOfficerId: row.issued_to_user_id,
    fieldOfficerName: row.field_officer_name,
    farmerId: row.farmer_id ?? null,
    farmerName: row.farmer_name ?? null,
    teaLandId: row.tea_land_id,
    landName: row.land_name,
    remarks: row.remarks ?? '',
    createdAt: row.created_at,
  };
}

async function findOptions(factory) {
  const [chemicalResult, officerResult, landResult] = await Promise.all([
    pool.query(
      `SELECT id, chemical_type, product_name, active_ingredient
       FROM public.approved_agrochemicals
       WHERE is_active = TRUE
       ORDER BY chemical_type, product_name`,
    ),
    pool.query(
      `SELECT id, full_name, employee_id
       FROM public.users
       WHERE role = 'field-officer'
         AND (
           factory_id = $1
           OR (
             factory_id IS NULL
             AND factory IS NOT NULL
             AND lower(regexp_replace(btrim(factory), '\\s+', ' ', 'g'))
               = lower(regexp_replace(btrim($2), '\\s+', ' ', 'g'))
           )
         )
       ORDER BY full_name, id`,
      [factory.id, factory.name],
    ),
    pool.query(
      `SELECT land.id, land.land_name, farmer.full_name AS farmer_name
       FROM public.tea_lands AS land
       JOIN public.users AS farmer ON farmer.id = land.farmer_id
       WHERE farmer.role = 'farmer'
         AND (
           farmer.factory_id = $1
           OR (
             farmer.factory_id IS NULL
             AND farmer.factory IS NOT NULL
             AND lower(regexp_replace(btrim(farmer.factory), '\\s+', ' ', 'g'))
               = lower(regexp_replace(btrim($2), '\\s+', ' ', 'g'))
           )
         )
       ORDER BY land.land_name, land.id`,
      [factory.id, factory.name],
    ),
  ]);

  return {
    chemicals: chemicalResult.rows.map((row) => ({
      id: row.id,
      chemicalType: row.chemical_type,
      productName: row.product_name,
      activeIngredient: row.active_ingredient,
    })),
    fieldOfficers: officerResult.rows.map((row) => ({
      id: row.id,
      fullName: row.full_name,
      employeeId: row.employee_id ?? null,
    })),
    teaLands: landResult.rows.map((row) => ({
      id: row.id,
      landName: row.land_name,
      farmerName: row.farmer_name,
    })),
  };
}

async function findStock(factory) {
  const { rows } = await pool.query(
    `SELECT stock.id, stock.approved_agrochemical_id, stock.quantity, stock.unit,
            chemical.chemical_type, chemical.product_name
     FROM public.factory_chemical_stock AS stock
     JOIN public.approved_agrochemicals AS chemical
       ON chemical.id = stock.approved_agrochemical_id
     WHERE stock.factory_id = $1
       AND stock.approval_status = 'approved'
       AND stock.quantity > 0
       AND chemical.is_active = TRUE
     ORDER BY chemical.product_name, stock.created_at, stock.id`,
    [factory.id],
  );
  return rows.map(mapStock);
}

async function findOrders(factory, userId) {
  const { rows } = await pool.query(
    `SELECT orders.*, creator.full_name AS created_by_name
     FROM public.factory_chemical_orders AS orders
     JOIN public.users AS creator ON creator.id = orders.created_by
     WHERE orders.factory_id = $1
     ORDER BY orders.updated_at DESC, orders.id DESC`,
    [factory.id],
  );
  if (rows.length === 0) return [];

  const itemsResult = await pool.query(
    `SELECT item.*, chemical.chemical_type, chemical.product_name
     FROM public.factory_chemical_order_items AS item
     JOIN public.approved_agrochemicals AS chemical
       ON chemical.id = item.approved_agrochemical_id
     WHERE item.order_id = ANY($1::UUID[])
     ORDER BY item.created_at, item.id`,
    [rows.map((row) => row.id)],
  );
  const itemsByOrder = new Map();
  for (const item of itemsResult.rows) {
    const items = itemsByOrder.get(item.order_id) ?? [];
    items.push(mapItem(item));
    itemsByOrder.set(item.order_id, items);
  }

  return rows.map((row) => mapOrder(row, itemsByOrder.get(row.id) ?? [], userId));
}

async function findOrder(factory, userId, orderId) {
  const { rows } = await pool.query(
    `SELECT orders.*, creator.full_name AS created_by_name
     FROM public.factory_chemical_orders AS orders
     JOIN public.users AS creator ON creator.id = orders.created_by
     WHERE orders.factory_id = $1 AND orders.id = $2
     LIMIT 1`,
    [factory.id, orderId],
  );
  if (!rows[0]) return null;

  const itemsResult = await pool.query(
    `SELECT item.*, chemical.chemical_type, chemical.product_name
     FROM public.factory_chemical_order_items AS item
     JOIN public.approved_agrochemicals AS chemical
       ON chemical.id = item.approved_agrochemical_id
     WHERE item.order_id = $1
     ORDER BY item.created_at, item.id`,
    [orderId],
  );
  return mapOrder(rows[0], itemsResult.rows.map(mapItem), userId);
}

async function insertItems(db, orderId, items) {
  const chemicalIds = [...new Set(items.map((item) => item.approvedAgrochemicalId))];
  const activeResult = await db.query(
    `SELECT id
     FROM public.approved_agrochemicals
     WHERE id = ANY($1::UUID[]) AND is_active = TRUE`,
    [chemicalIds],
  );
  if (activeResult.rows.length !== chemicalIds.length) return false;

  for (const item of items) {
    await db.query(
      `INSERT INTO public.factory_chemical_order_items (
         order_id, approved_agrochemical_id, quantity, unit,
         expected_usage_period, remarks
       ) VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        orderId,
        item.approvedAgrochemicalId,
        item.quantity,
        item.unit,
        item.expectedUsagePeriod,
        item.remarks || null,
      ],
    );
  }
  return true;
}

async function createOrder(factory, userId, order) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows } = await db.query(
      `INSERT INTO public.factory_chemical_orders (
         factory_id, created_by, remarks, status
       ) VALUES ($1, $2, $3, 'Draft')
       RETURNING id`,
      [factory.id, userId, order.remarks || null],
    );
    if (!(await insertItems(db, rows[0].id, order.items))) {
      await db.query('ROLLBACK');
      return { error: 'CHEMICAL_NOT_AVAILABLE' };
    }
    await db.query('COMMIT');
    return { order: await findOrder(factory, userId, rows[0].id) };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

async function updateOrder(factory, userId, orderId, order) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows } = await db.query(
      `SELECT id, status
       FROM public.factory_chemical_orders
       WHERE id = $1 AND factory_id = $2 AND created_by = $3
       FOR UPDATE`,
      [orderId, factory.id, userId],
    );
    if (!rows[0]) {
      await db.query('ROLLBACK');
      return { error: 'ORDER_NOT_FOUND' };
    }

    await db.query(
      'DELETE FROM public.factory_chemical_order_items WHERE order_id = $1',
      [orderId],
    );
    if (!(await insertItems(db, orderId, order.items))) {
      await db.query('ROLLBACK');
      return { error: 'CHEMICAL_NOT_AVAILABLE' };
    }
    await db.query(
      `UPDATE public.factory_chemical_orders
       SET remarks = $4, status = 'Draft', submitted_at = NULL, updated_at = NOW()
       WHERE id = $1 AND factory_id = $2 AND created_by = $3`,
      [orderId, factory.id, userId, order.remarks || null],
    );
    await db.query('COMMIT');
    return { order: await findOrder(factory, userId, orderId) };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

async function submitOrder(factory, userId, orderId) {
  const { rows } = await pool.query(
    `UPDATE public.factory_chemical_orders AS orders
     SET status = 'Submitted', submitted_at = NOW(), updated_at = NOW()
     WHERE orders.id = $1
       AND orders.factory_id = $2
       AND orders.created_by = $3
       AND orders.status IN ('Draft', 'Submitted')
       AND EXISTS (
         SELECT 1
         FROM public.factory_chemical_order_items AS item
         WHERE item.order_id = orders.id
       )
     RETURNING orders.id`,
    [orderId, factory.id, userId],
  );
  if (!rows[0]) return null;
  return findOrder(factory, userId, orderId);
}

async function findDistributions(factory) {
  const { rows } = await pool.query(
    `SELECT distribution.*, chemical.product_name,
            officer.full_name AS field_officer_name, land.land_name
     FROM public.factory_chemical_distributions AS distribution
     JOIN public.factory_chemical_stock AS stock
       ON stock.id = distribution.stock_id
      AND stock.factory_id = distribution.factory_id
     JOIN public.approved_agrochemicals AS chemical
       ON chemical.id = stock.approved_agrochemical_id
     JOIN public.users AS officer ON officer.id = distribution.issued_to_user_id
     JOIN public.tea_lands AS land ON land.id = distribution.tea_land_id
     LEFT JOIN public.users AS farmer
       ON farmer.id = land.farmer_id
      AND farmer.role = 'farmer'
     WHERE distribution.factory_id = $1
     ORDER BY distribution.distribution_date DESC, distribution.created_at DESC`,
    [factory.id],
  );
  return rows.map(mapDistribution);
}

async function createDistribution(factory, userId, distribution) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows: stockRows } = await db.query(
      `SELECT stock.id, stock.quantity, stock.unit
       FROM public.factory_chemical_stock AS stock
       JOIN public.approved_agrochemicals AS chemical
         ON chemical.id = stock.approved_agrochemical_id
       WHERE stock.id = $1
         AND stock.factory_id = $2
         AND stock.approval_status = 'approved'
         AND chemical.is_active = TRUE
       FOR UPDATE OF stock`,
      [distribution.stockId, factory.id],
    );
    const stock = stockRows[0];
    if (!stock) {
      await db.query('ROLLBACK');
      return { error: 'STOCK_NOT_AVAILABLE' };
    }
    if (Number(stock.quantity) < distribution.quantity) {
      await db.query('ROLLBACK');
      return { error: 'INSUFFICIENT_STOCK' };
    }

    const { rows: officerRows } = await db.query(
      `SELECT id
       FROM public.users
       WHERE id = $1
         AND role = 'field-officer'
         AND (
           factory_id = $2
           OR (
             factory_id IS NULL
             AND factory IS NOT NULL
             AND lower(regexp_replace(btrim(factory), '\\s+', ' ', 'g'))
               = lower(regexp_replace(btrim($3), '\\s+', ' ', 'g'))
           )
         )
       LIMIT 1
       FOR SHARE`,
      [distribution.fieldOfficerId, factory.id, factory.name],
    );
    if (!officerRows[0]) {
      await db.query('ROLLBACK');
      return { error: 'FIELD_OFFICER_NOT_FOUND' };
    }

    const { rows: landRows } = await db.query(
      `SELECT land.id
       FROM public.tea_lands AS land
       JOIN public.users AS farmer ON farmer.id = land.farmer_id
       WHERE land.id = $1
         AND farmer.role = 'farmer'
         AND (
           farmer.factory_id = $2
           OR (
             farmer.factory_id IS NULL
             AND farmer.factory IS NOT NULL
             AND lower(regexp_replace(btrim(farmer.factory), '\\s+', ' ', 'g'))
               = lower(regexp_replace(btrim($3), '\\s+', ' ', 'g'))
           )
         )
       LIMIT 1
       FOR SHARE OF land, farmer`,
      [distribution.teaLandId, factory.id, factory.name],
    );
    if (!landRows[0]) {
      await db.query('ROLLBACK');
      return { error: 'TEA_LAND_NOT_FOUND' };
    }

    const { rows } = await db.query(
      `UPDATE public.factory_chemical_stock
       SET quantity = quantity - $3
       WHERE id = $1
         AND factory_id = $2
         AND approval_status = 'approved'
         AND quantity >= $3
       RETURNING id`,
      [distribution.stockId, factory.id, distribution.quantity],
    );
    if (!rows[0]) {
      await db.query('ROLLBACK');
      return { error: 'INSUFFICIENT_STOCK' };
    }

    const { rows: distributionRows } = await db.query(
      `INSERT INTO public.factory_chemical_distributions (
         factory_id, stock_id, issued_to_user_id, tea_land_id, created_by,
         activity, quantity, unit, distribution_date, remarks
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::DATE, $10)
       RETURNING *`,
      [
        factory.id,
        distribution.stockId,
        distribution.fieldOfficerId,
        distribution.teaLandId,
        userId,
        distribution.activity,
        distribution.quantity,
        stock.unit,
        distribution.date,
        distribution.remarks || null,
      ],
    );

    await db.query('COMMIT');
    const { rows: resultRows } = await pool.query(
      `SELECT distribution.*, chemical.product_name,
              officer.full_name AS field_officer_name, land.land_name
       FROM public.factory_chemical_distributions AS distribution
       JOIN public.factory_chemical_stock AS stock
         ON stock.id = distribution.stock_id
        AND stock.factory_id = distribution.factory_id
       JOIN public.approved_agrochemicals AS chemical
         ON chemical.id = stock.approved_agrochemical_id
       JOIN public.users AS officer ON officer.id = distribution.issued_to_user_id
       JOIN public.tea_lands AS land ON land.id = distribution.tea_land_id
       WHERE distribution.id = $1 AND distribution.factory_id = $2`,
      [distributionRows[0].id, factory.id],
    );
    return { distribution: resultRows[0] ? mapDistribution(resultRows[0]) : null };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

module.exports = {
  findOptions,
  findStock,
  findOrders,
  findOrder,
  createOrder,
  updateOrder,
  submitOrder,
  findDistributions,
  createDistribution,
};
