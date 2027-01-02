const express = require('express');
const FactoryChemicalOrder = require('../models/FactoryChemicalOrder');
const {
  authenticate,
  requireApprovedFactoryOfficer,
} = require('../middleware/auth');
const { findOfficerFactory } = require('../domain/factory-authorization');
const {
  uuidPattern,
  parseOrder,
  parseDistribution,
} = require('../validation/factory-chemical-orders');

const router = express.Router();

router.use(authenticate, requireApprovedFactoryOfficer);

async function getFactory(req) {
  return findOfficerFactory(req.user.id);
}

router.get('/options', async (req, res, next) => {
  try {
    const factory = await getFactory(req);
    const options = factory
      ? await FactoryChemicalOrder.findOptions(factory)
      : { chemicals: [], fieldOfficers: [], teaLands: [] };
    return res.status(200).json({ success: true, ...options });
  } catch (error) {
    return next(error);
  }
});

router.get('/stock', async (req, res, next) => {
  try {
    const factory = await getFactory(req);
    const stock = factory ? await FactoryChemicalOrder.findStock(factory) : [];
    return res.status(200).json({ success: true, stock });
  } catch (error) {
    return next(error);
  }
});

router.get('/orders', async (req, res, next) => {
  try {
    const factory = await getFactory(req);
    const orders = factory
      ? await FactoryChemicalOrder.findOrders(factory, req.user.id)
      : [];
    return res.status(200).json({ success: true, orders });
  } catch (error) {
    return next(error);
  }
});

router.post('/orders', async (req, res, next) => {
  const order = parseOrder(req.body);
  if (!order) {
    return res.status(400).json({
      success: false,
      message: 'Provide at least one valid approved chemical order line.',
    });
  }

  try {
    const factory = await getFactory(req);
    if (!factory) {
      return res.status(403).json({
        success: false,
        message: 'Your account is not assigned to a configured factory.',
      });
    }
    const result = await FactoryChemicalOrder.createOrder(factory, req.user.id, order);
    if (result.error === 'CHEMICAL_NOT_AVAILABLE') {
      return res.status(409).json({
        success: false,
        message: 'One or more selected chemicals are no longer approved.',
      });
    }
    return res.status(201).json({ success: true, order: result.order });
  } catch (error) {
    return next(error);
  }
});

router.get('/orders/:orderId', async (req, res, next) => {
  if (!uuidPattern.test(req.params.orderId)) {
    return res.status(400).json({ success: false, message: 'Invalid chemical order ID.' });
  }

  try {
    const factory = await getFactory(req);
    const order = factory
      ? await FactoryChemicalOrder.findOrder(factory, req.user.id, req.params.orderId)
      : null;
    if (!order) {
      return res.status(404).json({ success: false, message: 'Chemical order not found.' });
    }
    return res.status(200).json({ success: true, order });
  } catch (error) {
    return next(error);
  }
});

router.patch('/orders/:orderId', async (req, res, next) => {
  if (!uuidPattern.test(req.params.orderId)) {
    return res.status(400).json({ success: false, message: 'Invalid chemical order ID.' });
  }
  const order = parseOrder(req.body);
  if (!order) {
    return res.status(400).json({
      success: false,
      message: 'Provide at least one valid approved chemical order line.',
    });
  }

  try {
    const factory = await getFactory(req);
    if (!factory) {
      return res.status(403).json({
        success: false,
        message: 'Your account is not assigned to a configured factory.',
      });
    }
    const result = await FactoryChemicalOrder.updateOrder(
      factory,
      req.user.id,
      req.params.orderId,
      order,
    );
    if (result.error === 'ORDER_NOT_FOUND') {
      return res.status(404).json({ success: false, message: 'Editable chemical order not found.' });
    }
    if (result.error === 'CHEMICAL_NOT_AVAILABLE') {
      return res.status(409).json({
        success: false,
        message: 'One or more selected chemicals are no longer approved.',
      });
    }
    return res.status(200).json({ success: true, order: result.order });
  } catch (error) {
    return next(error);
  }
});

router.post('/orders/:orderId/submit', async (req, res, next) => {
  if (!uuidPattern.test(req.params.orderId)) {
    return res.status(400).json({ success: false, message: 'Invalid chemical order ID.' });
  }

  try {
    const factory = await getFactory(req);
    if (!factory) {
      return res.status(403).json({
        success: false,
        message: 'Your account is not assigned to a configured factory.',
      });
    }
    const order = await FactoryChemicalOrder.submitOrder(
      factory,
      req.user.id,
      req.params.orderId,
    );
    if (!order) {
      return res.status(404).json({ success: false, message: 'Submittable chemical order not found.' });
    }
    return res.status(200).json({ success: true, order });
  } catch (error) {
    return next(error);
  }
});

router.get('/distributions', async (req, res, next) => {
  try {
    const factory = await getFactory(req);
    const distributions = factory
      ? await FactoryChemicalOrder.findDistributions(factory)
      : [];
    return res.status(200).json({ success: true, distributions });
  } catch (error) {
    return next(error);
  }
});

router.post('/distributions', async (req, res, next) => {
  const distribution = parseDistribution(req.body);
  if (!distribution) {
    return res.status(400).json({
      success: false,
      message: 'Provide valid approved stock, Field Officer, tea land, activity, date, and quantity.',
    });
  }

  try {
    const factory = await getFactory(req);
    if (!factory) {
      return res.status(403).json({
        success: false,
        message: 'Your account is not assigned to a configured factory.',
      });
    }
    const result = await FactoryChemicalOrder.createDistribution(
      factory,
      req.user.id,
      distribution,
    );
    if (result.error === 'STOCK_NOT_AVAILABLE') {
      return res.status(404).json({ success: false, message: 'Approved stock not found.' });
    }
    if (result.error === 'INSUFFICIENT_STOCK') {
      return res.status(409).json({ success: false, message: 'The approved stock quantity is insufficient.' });
    }
    if (result.error === 'FIELD_OFFICER_NOT_FOUND') {
      return res.status(404).json({ success: false, message: 'Field Officer is not assigned to this factory.' });
    }
    if (result.error === 'TEA_LAND_NOT_FOUND') {
      return res.status(404).json({ success: false, message: 'Tea land is not assigned to this factory.' });
    }
    return res.status(201).json({ success: true, distribution: result.distribution });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
