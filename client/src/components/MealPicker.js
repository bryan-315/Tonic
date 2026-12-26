import { useState } from 'react';
import { Link } from 'react-router-dom';

import DiarySheet from './DiarySheet';
import FolderFilter from './FolderFilter';
import Icon from './Icon';
import Loading from './Loading';
import useCachedFetch from '../utils/useCachedFetch';
import useFolderFilter from '../utils/useFolderFilter';
import { OFFLINE_MESSAGE } from '../utils/connection';
import { recipeTotals, perPortion, indexById, formatKcal } from '../utils/macros';
import { servingText } from '../utils/ingredientText';
import { favoritesFirst } from '../utils/sortList';
import { recipeToMealForm, ingredientToMealForm, foodsToMealForm } from '../utils/diaryMeals';

import pickerStyles from '../styles/IngredientPicker.module.css';
import styles from '../styles/Diary.module.css';

// "What did you eat?": one panel with two tabs, Recipes | Foods, and a search box.
// Recipes: tapping one calls onPick(form) with a ready-to-fill "log a meal" form (see diaryMeals.js).
// Foods: tap to tick one or several (✓), then "Next". One food -> the usual "how much" form;
// several -> one meal with all of them (2026-12-17). Favourites (★) are listed first on both tabs.
//
// Props:
//   onPick(form): something was tapped
//   onClose():    ✕ / Escape
const MealPicker = ({ onPick, onClose }) => {
    const [tab, setTab] = useState('recipes');
    const [search, setSearch] = useState('');
    const [ticked, setTicked] = useState([]); // food IDs ticked on the Foods tab, in tap order
    const folderFilter = useFolderFilter(); // the folder dropdown on the Foods tab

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

    // Tap a food once to tick it, again to untick it
    const toggleFood = (id) => {
        setTicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    // "Next": one food -> its own form (as before); several -> one meal form with all of them
    const handleNext = () => {
        const foods = ticked.map((id) => data.ingredients.find((ing) => ing._id === id)).filter(Boolean);
        if (foods.length === 1) onPick(ingredientToMealForm(foods[0]));
        else if (foods.length > 1) onPick(foodsToMealForm(foods));
    };

    // Search ignores capitals and spaces around the text
    const query = search.trim().toLowerCase();
    const matches = (name) => name.toLowerCase().includes(query);

    // The tabs + search box, shown under the title
    const top = (
        <>
            <div className={styles.tabs} role="tablist">
                {[['recipes', 'Recipes'], ['ingredients', 'Foods']].map(([key, label]) => (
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
                placeholder={tab === 'recipes' ? 'Search my recipes' : 'Search my foods'}
                aria-label={tab === 'recipes' ? 'Search my recipes' : 'Search my foods'}
                autoComplete="off"
            />
            {tab === 'ingredients' && <FolderFilter filter={folderFilter} />}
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
        // Favourites (★) first, so the recipes you make most are at the top
        const shown = favoritesFirst(data.recipes.filter((recipe) => matches(recipe.name)));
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
                                    <span className={pickerStyles.name}>
                                        {recipe.favorite && <span className={pickerStyles.favMark} role="img" aria-label="Favourite"><Icon name="star" filled /></span>}
                                        {recipe.name}
                                    </span>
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
        const shown = favoritesFirst(folderFilter.apply(data.ingredients).filter((ing) => matches(ing.name)));
        content = data.ingredients.length === 0 ? (
            <p className={pickerStyles.message}>
                You don't have any foods yet. <Link to="/foods/new">Add one</Link>
            </p>
        ) : shown.length === 0 ? (
            <p className={pickerStyles.message}>{folderFilter.nothingText(search)}</p>
        ) : (
            <ul className={pickerStyles.list}>
                {shown.map((ing) => {
                    const isTicked = ticked.includes(ing._id);
                    return (
                        <li key={ing._id}>
                            {/* aria-pressed says whether it's ticked (same as the recipe form's list) */}
                            <button
                                type="button"
                                className={`${pickerStyles.row} ${isTicked ? pickerStyles.rowSelected : ''}`}
                                onClick={() => toggleFood(ing._id)}
                                aria-pressed={isTicked}
                            >
                                <span className={pickerStyles.check} aria-hidden="true">{isTicked && <Icon name="check" />}</span>
                                <span className={pickerStyles.rowText}>
                                    <span className={pickerStyles.name}>
                                        {ing.favorite && <span className={pickerStyles.favMark} role="img" aria-label="Favourite"><Icon name="star" filled /></span>}
                                        {ing.name}
                                    </span>
                                    <span className={pickerStyles.serving}>
                                        {servingText(ing.serving)} · {formatKcal(ing.calories)}
                                    </span>
                                </span>
                                {ing.imageUrl && <img src={ing.imageUrl} alt="" className={pickerStyles.thumb} />}
                            </button>
                        </li>
                    );
                })}
            </ul>
        );
    }

    return (
        <DiarySheet
            title="Add a meal"
            onClose={onClose}
            top={top}
            // The Next button, only on the Foods tab
            footer={tab === 'ingredients' && data ? (
                <button type="button" className={pickerStyles.addBtn} onClick={handleNext} disabled={ticked.length === 0}>
                    {ticked.length === 0
                        ? 'Tap foods to pick them'
                        : ticked.length === 1 ? 'Next' : `Next (${ticked.length} foods)`}
                </button>
            ) : null}
        >
            {content}
        </DiarySheet>
    );
};

export default MealPicker;
