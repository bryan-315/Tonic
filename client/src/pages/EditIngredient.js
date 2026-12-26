import { useState, useEffect, useCallback } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';

import Loading from '../components/Loading';
import IngredientForm, { ingredientToForm } from '../components/IngredientForm';
import DeleteIngredientDialog from '../components/DeleteIngredientDialog';

import styles from '../styles/Ingredients.module.css';

const EditIngredient = () => {
    // Hooks first, before any early return
    const { id } = useParams();
    const { user, authFetch } = useAuth();
    const navigate = useNavigate();
    // The list this food was opened from (maybe inside a folder), sent along by FoodCard.js,
    // so saving goes back to the same place. Opened another way: the normal list.
    const backTo = useLocation().state?.from || '/foods';

    const [ingredient, setIngredient] = useState(null); // the saved ingredient (null = loading)
    const [formData, setFormData] = useState(null);     // the same data, as form text
    const [usedIn, setUsedIn] = useState([]);           // recipes using it: [{ _id, name, onlyThisIngredient }]
    const [dialogOpen, setDialogOpen] = useState(false); // the "used in recipes" pop-up
    const [error, setError] = useState('');
    const [deleting, setDeleting] = useState(false);
    // Depend on the ID, not the whole user object: the app refreshes `user` once on load
    // (a new object with the same ID), and that should not trigger a second fetch
    const userId = user?._id;

    // Load the ingredient to edit
    useEffect(() => {
        if (!userId) return;

        const loadIngredient = async () => {
            setError('');
            try {
                const res = await authFetch(`/api/ingredients/${id}`);
                const data = await res.json();
                if (!res.ok) throw new Error(data.message || 'Could not load this food.');
                setIngredient(data.ingredient);
                setUsedIn(data.usedIn);
                setFormData(ingredientToForm(data.ingredient));
            } catch (err) {
                setError(err.message === 'Failed to fetch'
                    ? 'Network error - is the server running?'
                    : err.message);
            }
        };
        loadIngredient();
    }, [id, userId, authFetch]);

    // Save changes. Throwing an Error makes the form show its message.
    const handleUpdate = async (payload) => {
        const res = await authFetch(`/api/ingredients/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Could not save your changes.');

        toast.success(`${data.ingredient.name} updated!`);
        navigate(backTo);
    };

    // Send the delete. `choice` is "remove" or "keep" when recipes use it, otherwise undefined.
    const sendDelete = async (choice) => {
        setDeleting(true);
        try {
            const url = choice ? `/api/ingredients/${id}?recipes=${choice}` : `/api/ingredients/${id}`;
            const res = await authFetch(url, { method: 'DELETE' });
            const data = await res.json();

            // 409 = a recipe started using it since this page loaded (e.g. in another tab).
            // The server sends the up-to-date list, so show the pop-up with it.
            if (res.status === 409 && data.usedIn) {
                setUsedIn(data.usedIn);
                setDialogOpen(true);
                setDeleting(false);
                return;
            }
            if (!res.ok) throw new Error(data.message || 'Could not delete this food.');

            toast.success(data.message);
            navigate(backTo);
        } catch (err) {
            toast.error(err.message);
            setDeleting(false);
        }
    };

    const handleDelete = () => {
        // Not used in any recipe: the simple confirm is enough
        if (usedIn.length === 0) {
            if (window.confirm(`Delete ${ingredient.name}? This can't be undone.`)) sendDelete();
            return;
        }
        // Used in recipes: ask what should happen to them
        setDialogOpen(true);
    };

    // useCallback: the pop-up uses this inside its own useEffect (for the Escape key),
    // so it should be the SAME function on every render
    const closeDialog = useCallback(() => setDialogOpen(false), []);

    if (!user) {
        return (
            <p className={styles.prompt}>
                <Link to="/login">Log in</Link> to edit your foods.
            </p>
        );
    }

    if (error) {
        return (
            <div className={styles.page}>
                <p className={styles.errorBox} role="alert">{error}</p>
                <p className={styles.prompt}><Link to={backTo}>Back to my foods</Link></p>
            </div>
        );
    }

    if (!formData) {
        return <Loading message="Loading food..." />;
    }

    return (
        <div className={styles.page}>
            <h2 className={styles.heading}>Edit {ingredient.name}</h2>
            <br />
            <IngredientForm
                initialData={formData}
                onSubmit={handleUpdate}
                submitLabel="Save changes"
            />

            <div className={styles.dangerZone}>
                <button
                    type="button"
                    className={styles.deleteBtn}
                    onClick={handleDelete}
                    disabled={deleting}
                >
                    {deleting ? 'Deleting…' : 'Delete food'}
                </button>
                {/* Said up front, so the pop-up isn't a surprise */}
                {usedIn.length > 0 && (
                    <p className={styles.serving}>
                        Used in {usedIn.length} recipe{usedIn.length === 1 ? '' : 's'}: {usedIn.map((r) => r.name).join(', ')}
                    </p>
                )}
            </div>

            {dialogOpen && (
                <DeleteIngredientDialog
                    name={ingredient.name}
                    usedIn={usedIn}
                    onChoose={sendDelete}
                    onCancel={closeDialog}
                    busy={deleting}
                />
            )}
        </div>
    );
};

export default EditIngredient;
