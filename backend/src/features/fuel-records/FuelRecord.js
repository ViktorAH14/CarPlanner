/**
 * FuelRecord Model
 * Defines the structure of the fuel_records table in PostgreSQL.
 * A fuel record represents a single refueling event of the user's car.
 *
 * @typedef {Object} FuelRecordAttributes
 * @property {number} id - Unique identifier for the record.
 * @property {number} userId - Owner of the record (FK to users.id).
 * @property {string} date - Refueling date (DATEONLY, 'YYYY-MM-DD').
 * @property {number} odometerKm - Odometer reading in km at the time of refueling.
 * @property {number} volumeLiters - Amount of fuel in liters.
 * @property {number} pricePerLiter - Price per liter in rubles.
 * @property {number} totalCost - Total cost of the refueling in rubles.
 * @property {boolean} fullTank - Whether the tank was filled completely.
 * @property {Date} createdAt - Timestamp of record creation.
 * @property {Date} updatedAt - Timestamp of last update.
 */

const { DataTypes } = require('sequelize');
const sequelize = require('../../shared/db/database').sequelize;

/**
 * Defines the FuelRecord model in Sequelize.
 * Column names live in snake_case (underscored: true), matching the
 * migration and the users table convention.
 *
 * @type {Model}
 */
const FuelRecord = sequelize.define(
  'FuelRecord',
  {
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    odometerKm: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    volumeLiters: {
      type: DataTypes.DECIMAL(8, 2),
      allowNull: false,
    },
    pricePerLiter: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    totalCost: {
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
    underscored: true, // snake_case columns: user_id, volume_liters, created_at...

    indexes: [
      // List & filter queries: all records of a user sorted by date.
      { fields: ['user_id', 'date'], name: 'fuel_records_user_id_date_idx' },
      // Sort by recently updated (not part of the first feature contract,
      // but kept in sync with the migration).
      {
        fields: ['user_id', 'updated_at'],
        name: 'fuel_records_user_id_updated_at_idx',
      },
    ],
  }
);

module.exports = FuelRecord;
