import { Outlet } from 'react-router-dom';

// Wraps every recipe page (see App.js), so they use the recipe colour where the rest of the
// app uses its main one. The colours are in styles/colors.css, under ".recipe-colors".
// <Outlet />: React Router puts the page you're on here.
const RecipeColors = () => (
    <div className="recipe-colors">
        <Outlet />
    </div>
);

export default RecipeColors;
