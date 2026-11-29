import 'dotenv/config';
import app from './app.js';

const PORT = process.env.PORT || 4000;

// Starts the Express app listening on PORT.
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});