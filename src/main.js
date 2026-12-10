import { createApp } from 'vue';
import App from './App.vue';
import router from './router/index.js';
import './styles/p5-theme.css';

const app = createApp(App);
app.use(router);
app.mount('#app');
