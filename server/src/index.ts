import 'dotenv/config';
import { production } from './config/auth';
import { User } from './models/User';
import { Flat } from './models/Flat';
import { Payment } from './models/Payment';
import app from './app';
import { connectDatabase } from './config/db';

async function startServer(): Promise<void> {
  try {
    await connectDatabase();
    await Promise.all([User.init(), Flat.init(), Payment.init()]);

    const port = Number(process.env.PORT ?? 5000);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('PORT must be an integer between 1 and 65535.');
    }

    app.listen(port, production ? '0.0.0.0' : 'localhost', () => {
      console.log(`Server listening on port ${port}`);
    });
  } catch (error) {
    console.error('Server startup failed:', error);
    process.exitCode = 1;
  }
}

void startServer();
