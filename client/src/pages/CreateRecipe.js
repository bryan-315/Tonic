import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';

import RecipeForm, { blankRecipeForm } from '../components/RecipeForm';

import styles from '../styles/Ingredients.module.css';

const CreateRecipe = () => {
    const { user, authFetch } = useAuth();
    const navigate = useNavigate();

    // Called by RecipeForm with the cleaned-up form data.
    // Throwing an Error makes the form show its message.
    const handleCreate = async (payload) => {
        const res = await authFetch('/api/recipes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Could not save the recipe.');

        toast.success(`${data.recipe.name} saved!`);
        // Show the new recipe. `replace` so Back doesn't return to a filled-in "New recipe" form.
        navigate(`/recipes/${data.recipe._id}`, { replace: true });
    };

    if (!user) {
        return (
            <p className={styles.prompt}>
                <Link to="/login">Log in</Link> to create recipes.
            </p>
        );
    }

    return (
        <div className={styles.page}>
            <h2 className={styles.heading}>New recipe</h2>
            <br />
            <RecipeForm
                initialData={blankRecipeForm}
                onSubmit={handleCreate}
                submitLabel="Save recipe"
            />
        </div>
    );
};

export default CreateRecipe;
