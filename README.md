# Tasteorama Backend API

RESTful backend service for the **Tasteorama** recipe platform, built with Node.js, Express, and MongoDB (Mongoose). It handles cookie-based authentication and sessions, recipe CRUD operations, favorites, search and filtering with pagination, structured ingredient/category collections, and centralized request validation.

- **Production API:** `https://backend-tasteorama-prod.onrender.com`
- **Frontend Repository:** `https://github.com/HalynaChuvaieva/frontend-tasteorama`

---

## Key Features

- **Modular layered architecture:** Separates routing, request validation, authentication middleware, controllers, database services, and Mongoose models.
- **Cookie-based authentication & sessions:** Uses `bcrypt` for password hashing and manages user sessions via `accessToken`, `refreshToken`, and `sessionId` cookies.
- **Recipe management & favorites:** Full recipe lifecycle (list, detail view, personal recipes, create, delete) plus adding and removing favorites.
- **Search, filtering & pagination:** Query recipes by category, ingredient, or title/keyword with validated pagination parameters.
- **Dynamic population:** Categories and ingredients are stored in dedicated MongoDB collections and populated dynamically when fetching recipe details.
- **Strict request validation:** Uses `celebrate` and `Joi` schemas (including custom MongoDB `ObjectId` validation) before requests reach controllers.
- **Centralized error handling:** Integrates `celebrate` error middleware and a global error handler for standardized error responses.
- **Media integration:** Configured for Cloudinary via environment variables.
- **Cross-origin ready:** Works with the Vercel-hosted Next.js frontend using CORS with `credentials: true`.

---

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express
- **Database & ODM:** MongoDB, Mongoose
- **Validation:** `celebrate`, `Joi`
- **Security & Auth:** `bcrypt`, cookie-based sessions
- **Media Storage:** Cloudinary
- **Hosting:** Render

---

## Project Structure

> Adjust paths below if your modules live at the repository root instead of `src/`.

```text
backend-tasteorama/
├── src/
│   ├── server.js               # App entry point, middleware, celebrate error handler, route mounting
│   ├── routes/
│   │   ├── authRoutes.js       # /api/auth endpoints
│   │   ├── recipesRoutes.js    # /api/recipes endpoints
│   │   └── ...                 # Users, categories, and ingredients routes
│   ├── controllers/
│   │   ├── authController.js   # Auth & session request handlers
│   │   ├── recipesController.js# Recipe CRUD, search, and favorite handlers
│   │   └── ...                 # Users, categories, and ingredients controllers
│   ├── services/               # Encapsulated Mongoose database queries
│   ├── models/                 # Mongoose schemas: User, Session, Recipe, Category, Ingredient
│   ├── middlewares/            # Auth protection, 404 handler, global error handler
│   └── validation/             # celebrate/Joi schemas and custom validators
├── .env.example                # Add if not present
└── package.json
```

---

## Data Models

The MongoDB database is structured around five Mongoose models:

| Model | Purpose |
| --- | --- |
| `User` | Stores registered user accounts and hashed passwords (`bcrypt`). |
| `Session` | Tracks active user sessions tied to `accessToken`, `refreshToken`, and `sessionId` cookies. |
| `Recipe` | Stores recipe records linked to categories, ingredients, and authors; supports population on read. |
| `Category` | Reference collection for food categories. |
| `Ingredient` | Reference collection for structured ingredients. |

---

## API Endpoints

Routes marked with `*` should be double-checked against the exact path and HTTP method in your `routes/` files before publishing.

### Auth (`/api/auth` — `authRoutes.js`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` `*` | No | Registers a new user, hashes the password with `bcrypt`, and creates a session with cookies. |
| `POST` | `/api/auth/login` `*` | No | Authenticates a user and sets `accessToken`, `refreshToken`, and `sessionId` cookies. |
| `POST` | `/api/auth/refresh` `*` | Cookie | Refreshes the user session and rotates authentication cookies. |
| `GET` | `/api/auth/session` `*` | Cookie | Checks/manages the current session state. |
| `POST` | `/api/auth/logout` `*` | Yes | Ends the active session and clears auth cookies. |

### Users (`/api/users`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/users/current` | Yes | Returns the authenticated user's profile data. |

### Recipes (`/api/recipes` — `recipesRoutes.js`)

| Method | Endpoint | Auth | Validation / Description |
| --- | --- | --- | --- |
| `GET` | `/api/recipes` | No | Retrieves recipes with pagination and search/filtering (category, ingredient, keyword/title). Validated by `getAllRecipesSchema`. |
| `GET` | `/api/recipes/:recipeId` `*` | No | Fetches full details for a single recipe with populated categories and ingredients. ID validated with `objectIdValidator`. |
| `GET` | `/api/recipes/<own-path>` `*` | Yes | Retrieves recipes created by the authenticated user. |
| `GET` | `/api/recipes/<favorites-path>` `*` | Yes | Retrieves recipes saved to the authenticated user's favorites. |
| `POST` | `/api/recipes` `*` | Yes | Creates a new recipe (supports JSON-parsed ingredients). Validated by `createRecipeSchema`. |
| `DELETE` | `/api/recipes/:recipeId` `*` | Yes | Deletes a recipe by ID. ID validated with `objectIdValidator`. |
| `POST` | `/api/recipes/:recipeId/favorite` | Yes | Adds the specified recipe to the authenticated user's favorites. |
| `DELETE` | `/api/recipes/:recipeId/favorite` | Yes | Removes the specified recipe from the authenticated user's favorites. |

### Categories (`/api/categories`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/categories` | No | Returns the list of food categories. |

### Ingredients (`/api/ingredients`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/ingredients` | No | Returns the list of ingredients. |

---

## Controllers & Services

- **`authController.js`:** Orchestrates registration, login, token refresh, session management, and logout while handling `bcrypt` password checks and session cookies (`accessToken`, `refreshToken`, `sessionId`).
- **`recipesController.js`:** Handles recipe retrieval (with pagination and filters), single-recipe views, personal recipes, creation, deletion, and favorite toggling (`POST` / `DELETE`).
- **Users, Categories & Ingredients controllers:** Return current authenticated user data and populate reference lists for categories and ingredients.
- **Services layer:** Isolates Mongoose queries and database logic from controllers so HTTP handling remains concise and testable.

---

## Validation & Middleware

Request integrity is enforced using **`celebrate`** (backed by **`Joi`**) before reaching controllers:

- **`getAllRecipesSchema`:** Validates query parameters for pagination and search filters (categories, keywords, and related filters).
- **`createRecipeSchema`:** Enforces required recipe fields and validates payload structure, including JSON-parsed ingredients.
- **`objectIdValidator`:** Custom Joi validator ensuring route/payload IDs are valid MongoDB `ObjectId` values.
- **Authentication middleware:** Protects private routes (`/api/users/current`, personal recipes, favorites, recipe creation/deletion, logout) by validating session cookies.
- **Error handling middleware:** `server.js` registers `celebrate`'s error middleware alongside a centralized global error handler to return consistent JSON responses for validation and runtime errors.

---

## Environment Variables

Create a `.env` file in the project root (do not commit it to Git):

```env
PORT=3000
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
API_KEY=your_cloudinary_api_key
API_SECRET=your_cloudinary_api_secret

# Replace with the exact variable names used in your config:
<MONGODB_URI_VAR>=your_mongodb_connection_string
```

Add any additional variables used by your codebase (such as CORS allowed origin, cookie/session secrets, or JWT secrets).

---

## Getting Started Locally

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/HalynaChuvaieva/backend-tasteorama.git](https://github.com/HalynaChuvaieva/backend-tasteorama.git)
   cd backend-tasteorama
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Create `.env` using the variables listed above.

4. **Run the server:**
   Check the exact script names in `package.json` (typically):
   ```bash
   # Development
   npm run dev

   # Production
   npm start
   ```

---

## Deployment (Render)

1. Push changes to the `main` branch of the repository.
2. Configure a **Web Service** on Render pointing to the repository.
3. Add all required `.env` variables under **Environment** (Render provides `PORT` automatically).
4. Ensure your CORS configuration allows requests from the deployed Vercel frontend URL with `credentials: true`.
5. Note: On Render's free tier, the first request after inactivity may take 30–60 seconds while the service wakes up.

> **Optional (if Swagger is configured):** API documentation is available at `/api-docs` (and raw OpenAPI JSON at `/api-docs.json`). Remove this note if Swagger has not been added yet.
