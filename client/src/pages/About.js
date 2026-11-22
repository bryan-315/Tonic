import styles from '../styles/Home.module.css';

const About = () => (
    <div className={styles.page}>
        <h2 className={styles.title}>About Tonic</h2>
        <p className={styles.text}>
            Tonic is a macro tracker for people who want to stay on top of their diets. Save the foods you use with
            their macros, build your recipes from them, and see exactly what's in a meal, for the
            whole pot or one portion.
        </p>
        <br />
        <p className={styles.text}>
            Only calories are required, so it's easy to start. Add protein, carbs and fat whenever
            you want more detail.
        </p>
        <br />
        <p className={styles.text}>
            Tonic started as a cocktail-sharing app for a web development bootcamp, and is being
            rebuilt step by step. Thanks for visiting.
        </p>
    </div>
);

export default About;
