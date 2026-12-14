import { useState } from 'react';
import { Link } from 'react-router-dom';

import DiarySheet from './DiarySheet';
import Loading from './Loading';
import useCachedFetch from '../utils/useCachedFetch';
import { OFFLINE_MESSAGE } from '../utils/connection';
import { recipeTotals, perPortion, indexById, formatKcal } from '../utils/macros';
import { servingText } from '../utils/ingredientText';
import { favoritesFirst } from '../utils/sortList';
import { recipeToMealForm, ingredientToMealForm } from '../utils/diaryMeals';

import pickerStyles from '../styles/IngredientPicker.module.css';
import styles from '../styles/Diary.module.css';

// "What did you eat?": one panel with two tabs, Recipes | Ingredients, and a search box.
// Tapping one calls onPick(form) with a ready-to-fill "log a meal" form (see diaryMeals.js).
//
// Props:
//   onPick(form): something was tapped
//   onClose():    ✕ / Escape
const MealPicker = ({ onPick, onClose }) => {
    const [tab, setTab] = useState('recipes');
    const [search, setSearch] = useState('');

    // The recipes and the ingredients, each from the copy saved on the phone first
    // (so this works offline), then the latest from the server. See utils/useCachedFetch.js.
    // Both requests run at the same time.
    const recipesRes = useCachedFetch('/api/recipes');
    const ingredientsRes = useCachedFetch('/api/ingredients');

    const error = recipesRes.error || ingredientsRes.error;
    // { recipes, recipeIngredientsById, ingredients } once both have arrived (null = loading)
    const data = recipesRes.data && ingredientsRes.data
        ? {
            recipes: recipesRes.data.recipes,
            // The ingredients the recipes use (including "kept" deleted ones), for the math
            recipeIngredientsById: indexById(recipesRes.data.ingredients),
            ingredients: ingredientsRes.data.ingredients,
        }
        : null;

    // Search ignores capitals and spaces around the text
    const query = search.trim().toLowerCase();
    const matches = (name) => name.toLowerCase().includes(query);

    // The tabs + search box, shown under the title
    const top = (
        <>
            <div className={styles.tabs} role="tablist">
                {[['recipes', 'Recipes'], ['ingredients', 'Ingredients']].map(([key, label]) => (
                    <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={tab === key}
                        className={`${styles.tab} ${tab === key ? styles.tabOn : ''}`}
                        onClick={() => setTab(key)}
                    >
                        {label}
                    </button>
                ))}
            </div>
            <input
                className={pickerStyles.search}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tab === 'recipes' ? 'Search my recipes' : 'Search my ingredients'}
                aria-label={tab === 'recipes' ? 'Search my recipes' : 'Search my ingredients'}
                autoComplete="off"
            />
        </>
    );

    let content;
    if (error) {
        // Offline with no saved copy yet (e.g. a new phone that's never been online):
        // say what still works
        content = (
            <p className={pickerStyles.message} role="alert">
                {error === OFFLINE_MESSAGE
                    ? 'Can\'t reach the server, and there\'s no saved copy of your recipes on this device yet. Quick food and notes still work.'
                    : error}
            </p>
        );
    } else if (!data) {
        content = <Loading message="Loading..." />;
    } else if (tab === 'recipes') {
        const shown = data.recipes.filter((recipe) => matches(recipe.name));
        content = data.recipes.length === 0 ? (
            <p className={pickerStyles.message}>
                You don't have any recipes yet. <Link to="/recipes/new">Make one</Link>
            </p>
        ) : shown.length === 0 ? (
            <p className={pickerStyles.message}>No recipes match "{search.trim()}".</p>
        ) : (
            <ul className={pickerStyles.list}>
                {shown.map((recipe) => {
                    // A hint of its size: "315 kcal per burrito" or "1890 kcal in total"
                    const { totals } = recipeTotals(recipe.lines, data.recipeIngredientsById);
                    const one = recipe.portions ? perPortion(totals, recipe.portions.count) : null;
                    const hint = one
                        ? `${formatKcal(one.calories)} per ${recipe.portions.name}`
                        : `${formatKcal(totals.calories)} in total`;
                    return (
                        <li key={recipe._id}>
                            <button
                                type="button"
                                className={pickerStyles.row}
                                onClick={() => onPick(recipeToMealForm(recipe, data.recipeIngredientsById))}
                            >
                                <span className={pickerStyles.rowText}>
                                    <span className={pickerStyles.name}>{recipe.name}</span>
                                    <span className={pickerStyles.serving}>{hint}</span>
                                </span>
                                {recipe.imageUrl && <img src={recipe.imageUrl} alt="" className={pickerStyles.thumb} />}
                            </button>
                        </li>
                    );
                })}
            </ul>
        );
    } else {
        // Favourites (★) first, so the things you eat most are at the top
        const shown = favoritesFirst(data.ingredients.filter((ing) => matches(ing.name)));
        content = data.ingredients.length === 0 ? (
            <p className={pickerStyles.message}>
                You don't have any ingredients yet. <Link to="/ingredients/new">Add one</Link>
            </p>
        ) : shown.length === 0 ? (
            <p className={pickerStyles.message}>No ingredients match "{search.trim()}".</p>
        ) : (
            <ul className={pickerStyles.list}>
                {shown.map((ing) => (
                    <li key={ing._id}>
                        <button
                            type="button"
                            className={pickerStyles.row}
                            onClick={() => onPick(ingredientToMealForm(ing))}
                        >
                            <span className={pickerStyles.rowText}>
                                <span className={pickerStyles.name}>
                                    {ing.favorite && <span className={pickerStyles.favMark} aria-label="Favourite">★</span>}
                                    {ing.name}
                                </span>
                                <span className={pickerStyles.serving}>
                                    {servingText(ing.serving)} · {formatKcal(ing.calories)}
                                </span>
                            </span>
                            {ing.imageUrl && <img src={ing.imageUrl} alt="" className={pickerStyles.thumb} />}
                        </button>
                    </li>
                ))}
            </ul>
        );
    }

    return (
        <DiarySheet title="Add a meal" onClose={onClose} top={top}>
            {content}
        </DiarySheet>
    );
};

export default MealPicker;
