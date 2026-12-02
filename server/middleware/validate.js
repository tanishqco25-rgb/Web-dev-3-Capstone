import mongoose from 'mongoose';
import AppError from '../utils/AppError.js';

export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) return next(result.error);
  req[source] = result.data;
  next();
};

export const validateIds = (...names) => (req, _res, next) => {
  for (const name of names) {
    if (!mongoose.isValidObjectId(req.params[name]) || String(req.params[name]).length !== 24) {
      return next(new AppError(`Invalid ${name}`, 400));
    }
  }
  next();
};
