'use strict';

/**
 * Creates the fuel_records table — the first feature table of the project.
 * Implements the API contract (docs/features/fuel-records): UUID v4 PK,
 * carId without FK (D4), soft delete column deleted_at (D2).
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('fuel_records', {
      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.UUIDV4, // server-generated (contract D1)
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      car_id: {
        type: Sequelize.UUID,
        allowNull: true, // no FK yet — cars feature does not exist (D4)
      },
      date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      volume: {
        type: Sequelize.DECIMAL(8, 2),
        allowNull: false,
      },
      odometer: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      price: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },
      full_tank: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true, // set by DELETE only (soft delete, D2)
      },
    });

    // Implementation detail (not in the contract): covering indexes for
    // list queries and future sync-by-updatedAt pagination.
    await queryInterface.addIndex('fuel_records', {
      fields: ['user_id', 'date'],
      name: 'fuel_records_user_id_date_idx',
    });

    await queryInterface.addIndex('fuel_records', {
      fields: ['user_id', 'updated_at'],
      name: 'fuel_records_user_id_updated_at_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('fuel_records');
  },
};
