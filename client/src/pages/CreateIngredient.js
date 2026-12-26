import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';

import IngredientForm, { blankIngredientForm } from '../components/IngredientForm';

import styles from '../styles/Ingredients.module.css';

const CreateIngredient = () => {
    const { user, authFetch } = useAuth();
    const navigate = useNavigate();
    // Sent along by the "+ New" button on My Foods (nothing if the page was opened another way):
    // where to go back to, and the folder that was open
    const { state } = useLocation();
    const backTo = state?.from || '/foods';
    // useState with a function: made once, so it stays the SAME object. IngredientForm starts
    // over whenever initialData changes, which would erase what's typed.
    const [initialData] = useState(() => ({ ...blankIngredientForm, folderId: state?.folderId || '' }));

    // Called by IngredientForm with the cleaned-up form data.
    // Throwing an Error makes the form show its message.
    const handleCreate = async (payload) => {
        const res = await authFetch('/api/ingredients', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Could not save the food.');

        toast.success(`${data.ingredient.name} saved!`);
        navigate(backTo);
    };

    if (!user) {
        return (
            <p className={styles.prompt}>
                <Link to="/login">Log in</Link> to add foods.
            </p>
        );
    }

    return (
        <div className={styles.page}>
            <h2 className={styles.heading}>New food</h2>
            <br />
            <IngredientForm
                initialData={initialData}
                onSubmit={handleCreate}
                submitLabel="Save food"
            />
        </div>
    );
};

export default CreateIngredient;
