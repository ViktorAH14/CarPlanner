# Changelog

## [0.5.1](https://github.com/ViktorAH14/CarPlanner/compare/backend-v0.5.0...backend-v0.5.1) (2026-12-26)


### Bug Fixes

* Stop leaking unknown error messages to API responses ([#51](https://github.com/ViktorAH14/CarPlanner/issues/51)) ([15dc481](https://github.com/ViktorAH14/CarPlanner/commit/15dc481663d9dc4d0e7697934c11728a9752d289))

## [0.5.0](https://github.com/ViktorAH14/CarPlanner/compare/backend-v0.4.0...backend-v0.5.0) (2026-12-23)


### Features

* **backend:** Filter fuel-records list by carId ([a1611a1](https://github.com/ViktorAH14/CarPlanner/commit/a1611a1d3a588469bc9e4facbe5008749314c25d))
* Filter fuel-records list by carId (?carId=) ([2ad538a](https://github.com/ViktorAH14/CarPlanner/commit/2ad538a1bf5267acd335eb652effe33d5f19c5f2))

## [0.4.0](https://github.com/ViktorAH14/CarPlanner/compare/backend-v0.3.0...backend-v0.4.0) (2026-12-15)


### Features

* **#24:** Add FuelRecord model and migration ([d70f031](https://github.com/ViktorAH14/CarPlanner/commit/d70f031b7663404db3aab8515e879bebca68aa52))
* **#24:** Add migrations infrastructure ([4fde3c1](https://github.com/ViktorAH14/CarPlanner/commit/4fde3c1edde8b85d77aa4ee266990aa6f17398ab))
* **#24:** Add PATCH alias for partial update, cover omitted-field validation ([012b832](https://github.com/ViktorAH14/CarPlanner/commit/012b832384d889df3d0e7ba23d4a7839dfe111dd))
* **#24:** Implement fuel-records API per contract ([ab1c8c2](https://github.com/ViktorAH14/CarPlanner/commit/ab1c8c2e1f26d849416f228bc3d6099fef5a06d4))
* **#24:** Use underscored column mapping in User model ([f11ea65](https://github.com/ViktorAH14/CarPlanner/commit/f11ea651105b6f447bc1d05c0ca0eae11a6c4e5d))


### Bug Fixes

* **#24:** Fix JSDoc type syntax in errors.js ([d03002c](https://github.com/ViktorAH14/CarPlanner/commit/d03002c1edeaefeb745de2636c0d1504f9387c19))
* Return 400 on malformed JSON, close DB pool in auth tests ([25c88d8](https://github.com/ViktorAH14/CarPlanner/commit/25c88d82a469c812f01f33b1230d5b06aeab1cc6))

## [0.3.0](https://github.com/ViktorAH14/CarPlanner/compare/backend-v0.2.0...backend-v0.3.0) (2026-12-01)


### Features

* **backend:** Add lint script for eslint.config.cjs ([39eba24](https://github.com/ViktorAH14/CarPlanner/commit/39eba24bb8a1f7170700b06a4d2f5421bd203ba4))

## [0.2.0](https://github.com/ViktorAH14/CarPlanner/compare/backend-v0.1.0...backend-v0.2.0) (2026-11-17)


### Features

* **auth:** add JWT middleware and protected routes ([1ab9da7](https://github.com/ViktorAH14/CarPlanner/commit/1ab9da77e9a0449e8ecb1831da7ccb33964579f4))
* **auth:** implement JWT token generation and integrate with existing auth flow ([728836e](https://github.com/ViktorAH14/CarPlanner/commit/728836ea65a03e4bc115790e03af9882ad659939))
* **backend:** Minimal configuration with user registration ([ced0fc2](https://github.com/ViktorAH14/CarPlanner/commit/ced0fc29637fdf68d8c03c1ff5a006af8dc55e7a))
* **docs:** add release automation docs and per-component versioning to READMEs ([3d48a0f](https://github.com/ViktorAH14/CarPlanner/commit/3d48a0f3e3c46d4ebcbaa83e79a345003aaf6d45)), closes [#14](https://github.com/ViktorAH14/CarPlanner/issues/14)


### Bug Fixes

* **test:** stabilize DB sync races and simplify Docker env ([066d784](https://github.com/ViktorAH14/CarPlanner/commit/066d784859a50b5dc582e80636bc99f0ed69dd5c))
