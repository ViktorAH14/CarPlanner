'use strict';

/**
 * Creates the fuel_records table — the first feature table of the project.
 * Schema is the single source of truth for both dev and test environments.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('fuel_records', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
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
      date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      odometer_km: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      volume_liters: {
        type: Sequelize.DECIMAL(8, 2),
        allowNull: false,
      },
      price_per_liter: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },
      total_cost: {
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
    });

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
