import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import claudeRouter from './routes/claude.js';

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use('/api', claudeRouter);

app.listen(port, () => console.log(`Backend listening on port ${port}`));
