/**
 * FuelRecord Model
 * Defines the structure of the fuel_records table in PostgreSQL.
 * A fuel record represents a single refueling event of the user's car.
 * Schema follows the fuel-records API contract (issue #24).
 *
 * @typedef {Object} FuelRecordAttributes
 * @property {string} id - UUID v4 primary key, server-generated.
 * @property {number} userId - Owner of the record (FK to users.id).
 * @property {string|null} carId - Optional car reference; no FK yet (D4).
 * @property {string} date - Refueling date (DATEONLY, 'YYYY-MM-DD').
 * @property {number} volume - Fuel volume in liters.
 * @property {number} odometer - Odometer reading in km.
 * @property {number} price - Total price for the volume in rubles.
 * @property {boolean} fullTank - Whether the tank was filled completely.
 * @property {Date} createdAt - Timestamp of record creation.
 * @property {Date} updatedAt - Timestamp of last update.
 * @property {Date|null} deletedAt - Soft delete timestamp; never serialized.
 */

const { DataTypes } = require('sequelize');
const sequelize = require('../../shared/db/database').sequelize;

/**
 * Defines the FuelRecord model in Sequelize.
 * Column names live in snake_case (underscored: true), matching the
 * migration and the users table convention. paranoid: true enables the
 * soft-delete semantics of the contract: deleted rows are excluded from
 * all reads automatically.
 *
 * @type {Model}
 */
const FuelRecord = sequelize.define(
  'FuelRecord',
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    carId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    volume: {
      type: DataTypes.DECIMAL(8, 2),
      allowNull: false,
    },
    odometer: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    fullTank: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    tableName: 'fuel_records', // Explicit table name in the database
    timestamps: true, // Adds createdAt and updatedAt columns
    underscored: true, // snake_case columns: user_id, car_id, full_tank, deleted_at...
    paranoid: true, // Soft delete: destroyed records get deleted_at and vanish from reads

    indexes: [
      // List & filter queries: user's records by date.
      { fields: ['user_id', 'date'], name: 'fuel_records_user_id_date_idx' },
      // Future sync-layer pagination by updatedAt.
      {
        fields: ['user_id', 'updated_at'],
        name: 'fuel_records_user_id_updated_at_idx',
      },
    ],
  }
);

module.exports = FuelRecord;
