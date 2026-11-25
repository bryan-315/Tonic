import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';

import Loading from '../components/Loading';
import RecipeForm, { recipeToForm } from '../components/RecipeForm';

import styles from '../styles/Ingredients.module.css';

const EditRecipe = () => {
    // Hooks first, before any early return
    const { id } = useParams();
    const { user, authFetch } = useAuth();
    const navigate = useNavigate();

    const [recipe, setRecipe] = useState(null);     // the saved recipe (null = loading)
    const [formData, setFormData] = useState(null); // the same data, as form text
    // The ingredients it uses, including "kept" ones the normal ingredient list leaves out
    const [recipeIngredients, setRecipeIngredients] = useState([]);
    const [error, setError] = useState('');
    const [deleting, setDeleting] = useState(false);
    // Depend on the ID, not the whole user object (see EditIngredient.js for why)
    const userId = user?._id;

    // Load the recipe to edit
    useEffect(() => {
        if (!userId) return;

        const loadRecipe = async () => {
            setError('');
            try {
                const res = await authFetch(`/api/recipes/${id}`);
                const data = await res.json();
                if (!res.ok) throw new Error(data.message || 'Could not load this recipe.');
                setRecipe(data.recipe);
                setRecipeIngredients(data.ingredients);
                setFormData(recipeToForm(data.recipe));
            } catch (err) {
                setError(err.message === 'Failed to fetch'
                    ? 'Network error - is the server running?'
                    : err.message);
            }
        };
        loadRecipe();
    }, [id, userId, authFetch]);

    // Save changes. Throwing an Error makes the form show its message.
    const handleUpdate = async (payload) => {
        const res = await authFetch(`/api/recipes/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Could not save your changes.');

        toast.success(`${data.recipe.name} updated!`);
        // Back to the recipe page, which loads the saved recipe fresh.
        // `replace` swaps the edit page out of the browser history, so the phone's
        // Back button doesn't return to this (already saved) form.
        navigate(`/recipes/${id}`, { replace: true });
    };

    const handleDelete = async () => {
        if (!window.confirm(`Delete ${recipe.name}? This can't be undone.`)) return;

        setDeleting(true);
        try {
            const res = await authFetch(`/api/recipes/${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Could not delete this recipe.');

            toast.success(`${recipe.name} deleted`);
            navigate('/recipes');
        } catch (err) {
            toast.error(err.message);
            setDeleting(false);
        }
    };

    if (!user) {
        return (
            <p className={styles.prompt}>
                <Link to="/login">Log in</Link> to edit your recipes.
            </p>
        );
    }

    if (error) {
        return (
            <div className={styles.page}>
                <p className={styles.errorBox} role="alert">{error}</p>
                <p className={styles.prompt}><Link to="/recipes">Back to my recipes</Link></p>
            </div>
        );
    }

    if (!formData) {
        return <Loading message="Loading recipe..." />;
    }

    return (
        <div className={styles.page}>
            <h2 className={styles.heading}>Edit {recipe.name}</h2>
            <br />
            <RecipeForm
                initialData={formData}
                onSubmit={handleUpdate}
                submitLabel="Save changes"
                recipeIngredients={recipeIngredients}
            />

            <div className={styles.dangerZone}>
                <button
                    type="button"
                    className={styles.deleteBtn}
                    onClick={handleDelete}
                    disabled={deleting}
                >
                    {deleting ? 'Deleting…' : 'Delete recipe'}
                </button>
            </div>
        </div>
    );
};

export default EditRecipe;
