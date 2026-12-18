import createHttpError from 'http-errors';
import {
  addRecipeToFavoritesService,
  getRecipeByIdService,
} from '../services/recipes.js';
import { Recipe } from '../models/recipe.js';
import { Ingredient } from '../models/ingredients.js';
import { Categories } from '../models/categories.js';
import { saveFileToCloudinary } from '../utils/saveFileToCloudinary.js';
import { User } from '../models/user.js';

export const getAllRecipes = async (req, res, next) => {
  try {
    const { page = 1, perPage = 12, category, ingredient, keyword } = req.query;

    const parsedPage = Number(page);
    const parsedPerPage = Number(perPage);
    const skip = (parsedPage - 1) * parsedPerPage;

    const recipesQuery = Recipe.find();

    if (keyword) {
      recipesQuery.where({ title: { $regex: keyword, $options: 'i' } });
    }

    if (category) {
      recipesQuery.where({ category: { $regex: category, $options: 'i' } });
    }

  if (ingredient) {
      const foundIngredients = await Ingredient.find({
        name: { $regex: ingredient, $options: 'i' },
      });

      if (foundIngredients.length > 0) {
        const ingredientIds = foundIngredients.map(ing => ing._id);

        recipesQuery.where('ingredients.id').in(ingredientIds);

      } else {
        recipesQuery.where('_id').equals('000000000000000000000000'); // Поверне []
      }
    }


    const [totalRecipes, recipes] = await Promise.all([
      recipesQuery.clone().countDocuments(),
      recipesQuery
        .skip(skip)
        .limit(parsedPerPage)
        .populate('ingredients.id', 'name img desc'),
    ]);

    const totalPages = Math.ceil(totalRecipes / parsedPerPage);

    res.status(200).json({
      page: parsedPage,
      perPage: parsedPerPage,
      totalRecipes,
      totalPages,
      recipes,
    });
  } catch (error) {
    next(error);
  }
};

export const getRecipeById = async (req, res, next) => {
  try {
    const { recipeId } = req.params;
    const recipe = await getRecipeByIdService(recipeId);
    if (!recipe) {
      throw createHttpError(404, 'Recipe not found');
    }
    res.status(200).json({
      status: 200,
      message: 'Recipe retrieved successfully',
      data: recipe,
    });
  } catch (error) {
    next(error);
  }
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const createRecipe = async (req, res, next) => {
  try {
    const {
      title,
      description,
      time,
      calories,
      category,
      ingredients,
      instructions,
    } = req.body;

    const categoryExists = await Categories.findOne({
      name: { $regex: `^${escapeRegex(category.trim())}$`, $options: 'i' },
    });
    if (!categoryExists) {
      throw createHttpError(400, 'Category not found');
    }

    const ingredientIds = ingredients.map((item) => item.id);
    const uniqueIds = [...new Set(ingredientIds)];
    const existingIngredientsCount = await Ingredient.countDocuments({
      _id: { $in: uniqueIds },
    });

    if (existingIngredientsCount !== uniqueIds.length) {
      throw createHttpError(400, 'One or more ingredients not found');
    }

    let thumb = null;
    if (req.file) {
      const result = await saveFileToCloudinary(req.file.buffer, {
        folder: 'recipes-app/recipes',
        publicId: `recipe_${req.user._id}_${Date.now()}`,
      });
      thumb = result?.secure_url || null;
    }

    const recipe = await Recipe.create({
      title,
      description,
      time,
      calories,
      category: categoryExists.name,
      ingredients,
      instructions,
      owner: req.user._id,
      thumb,
    });

    res.status(201).json(recipe);
  } catch (error) {
    next(error);
  }
};

export const getMyRecipes = async (req, res) => {
  const { page = 1, perPage = 12 } = req.query;

  const parsedPage = Number(page);
  const parsedPerPage = Number(perPage);
  const skip = (parsedPage - 1) * parsedPerPage;
  const recipesQuery = Recipe.find({ owner: req.user._id });

  const [totalRecipes, recipes] = await Promise.all([
    recipesQuery.clone().countDocuments(),
    recipesQuery.skip(skip).limit(parsedPerPage),
  ]);
  const totalPages = Math.ceil(totalRecipes / parsedPerPage);
  res.status(200).json({
    page: parsedPage,
    perPage: parsedPerPage,
    totalRecipes,
    totalPages,
    recipes,
  });
};

// Видаляємо рецепт з улюблених користувача
export const deleteRecipeFromFavorite = async (req, res, next) => {
  try {
    const { recipeId } = req.params; // Отримуємо ID рецепта з параметрів запиту
    const userId = req.user._id; // Отримуємо ID користувача з об'єкта req.user

    const recipe = await Recipe.findById(recipeId); // Перевіряємо, чи існує рецепт з таким ID

    if (!recipe) {
      // Якщо рецепт не знайдено, повертаємо помилку 404
      throw createHttpError(404, 'Recipe not found');
    }

    const updatedUser = await User.findByIdAndUpdate(
      // Оновлюємо документ користувача, видаляючи рецепт з масиву favorites
      userId,
      {
        $pull: { favorites: recipeId }, // Використовуємо оператор $pull для видалення ID рецепта з масиву favorites
      },
      { new: true }, // Параметр { new: true } повертає оновлений документ користувача після внесення змін
    );

    if (!updatedUser) {
      // Якщо користувача не знайдено (хоча це малоймовірно, оскільки він аутентифікований), повертаємо помилку 404
      throw createHttpError(404, 'User not found');
    }

    res.status(200).json({
      status: 200,
      message: 'Recipe removed from favorites',
      data: {
        recipeId,
      },
    });
  } catch (error) {
    next(error);
  }
};
export const addRecipeToFavorites = async (req, res, next) => {
  try {
    const { recipeId } = req.params;

    const user = await addRecipeToFavoritesService(req.user._id, recipeId);

    res.status(200).json({
      status: 200,
      message: 'Recipe added to favorites',
      data: user.favorites,
    });
  } catch (error) {
    next(error);
  }
};
// Отримуємо всі рецепти, які знаходяться у списку улюблених користувача
export const getFavoriteRecipes = async (req, res, next) => {
  try {
    const userId = req.user._id; // Отримуємо ID користувача з об'єкта req.user

    const { page = 1, perPage = 12 } = req.query;

    const parsedPage = Number(page);
    const parsedPerPage = Number(perPage);
    const skip = (parsedPage - 1) * parsedPerPage;

    const user = await User.findById(userId).populate({
      // Знаходимо користувача за його ID та виконуємо популяцію поля favorites
      path: 'favorites', // Вказуємо шлях до поля favorites, яке містить масив ID рецептів
      populate: {
        // Вказуємо, що ми хочемо отримати детальну інформацію про кожен рецепт, який знаходиться у favorites
        path: 'ingredients.id', // Вказуємо шлях до поля ingredients.id, яке містить ID інгредієнтів для кожного рецепта
        select: 'name img desc', // Вказуємо, що ми хочемо отримати лише поля name, img та desc для кожного інгредієнта
      },
    });

    if (!user) {
      // Якщо користувача не знайдено (хоча це малоймовірно, оскільки він аутентифікований), повертаємо помилку 404
      throw createHttpError(404, 'User not found');
    }

    const favorites = user.favorites || []; // Отримуємо масив улюблених рецептів користувача. Якщо favorites відсутній, використовуємо порожній масив за замовчуванням
    const totalFavorites = favorites.length; // Загальна кількість улюблених рецептів
    const totalPages = Math.ceil(totalFavorites / parsedPerPage);// Обчислюємо загальну кількість сторінок на основі кількості улюблених рецептів та кількості рецептів на сторінку
    const recipes = favorites.slice(skip, skip + parsedPerPage);// Використовуємо метод slice для отримання підмасиву рецептів, які відповідають поточній сторінці та кількості рецептів на сторінку
    res.status(200).json({
      status: 200,
      message: 'Favorite recipes retrieved successfully',
      page: parsedPage,
      perPage: parsedPerPage,
      totalRecipes: totalFavorites,
      totalPages,
      recipes,
    });
  } catch (error) {
    next(error);
  }
};
