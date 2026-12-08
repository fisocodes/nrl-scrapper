# NRL Match Classifier

A neural network that classifies the result of National Rugby League (NRL) matches from team statistics.

The project has three parts:

1. **Scraper**: downloads the statistics of every finished match from NRL.com.
2. **Database**: stores matches, teams and statistics in PostgreSQL through Drizzle ORM.
3. **Neural network**: trains a multilayer perceptron with TensorFlow.js that, given the statistics of a match, estimates the probability that the home team won.
4. **Comparison**: measures the network against two simpler classifiers, a decision tree and k nearest neighbours, on the same data.

Everything runs from a terminal interface built with [Ink](https://github.com/vadimdemedes/ink).

> The classifier uses statistics recorded **during** the match, so it explains a result rather than predicting a future one.

## Requirements

- Node.js 22 or later
- PostgreSQL 14 or later

## Setup

```bash
npm install
cp .env.example .env    # then edit the database credentials
npm run db:push         # creates the tables
```

All settings are read from `.env`:

| Variable | Default | Meaning |
| --- | --- | --- |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL` | `localhost`, `5432`, `nrl-scrapper`, `admin`, `admin`, `false` | PostgreSQL connection |
| `NRL_COMPETITION_ID` | `111` | NRL.com competition (111 is the NRL Telstra Premiership) |
| `SCRAPER_MIN_DELAY_MS`, `SCRAPER_MAX_DELAY_MS` | `3000`, `5000` | Random pause between requests to NRL.com |
| `SCRAPER_TIMEOUT_MS` | `15000` | Time limit for each request |
| `SCRAPER_MAX_RETRIES` | `3` | Retries for failed requests, with an increasing pause |
| `ARTIFACTS_DIR` | `artifacts` | Where the trained model is saved |

## Usage

Run `npm start` to open the interactive menu, or run a command directly:

| Command | What it does |
| --- | --- |
| `npm start` | Interactive menu |
| `npm run status` | Matches stored and the saved model |
| `npm run scrape -- --from 2015 --to 2026` | Downloads and stores the finished matches of those seasons (`--season 2026` for one) |
| `npm run experiment` | Compares network architectures on the validation set |
| `npm run train -- --layers 16 --epochs 40` | Trains the final model, evaluates it once on the test set and saves it |
| `npm run predict -- 20261110110` | Classifies a stored match with the saved model |
| `npm run compare` | Compares the saved network with a decision tree and k-NN on the test set |

Options left out are asked for interactively. Run `npm start -- help` for the full list.

### Typical workflow

1. **Scrape** the seasons you want. Each season takes about 15 minutes because the scraper waits 3–5 seconds between requests. Matches already stored are left unchanged and counted as "already stored", so an interrupted run can simply be started again without creating duplicates.
2. **Run the experiments.** Every architecture in the grid (no hidden layer; one layer of 4, 8 or 16 neurons; two layers of 4-2, 8-4 or 16-8) is trained with seeds 1 to 5. The table shows the average validation accuracy, its range and the average epoch at which the validation loss was lowest. The best row is highlighted with the command to train it.
3. **Train the final model** with the chosen architecture and epoch count. This is the only step that uses the test set; report its accuracy as the final result and do not use it to tune the network.
4. **Classify** matches with the saved model.
5. **Compare** the saved network with the decision tree and k-NN (see below).

## How the model works

- **Inputs**: 11 team statistics, each as the difference home − away: completion rate, all run metres, post contact metres, line breaks, tackle breaks, offloads, kicking metres, effective tackle %, missed tackles, errors and penalties conceded.
- **Output**: one sigmoid neuron with the probability that the home team won. Above 0.5 means "home team won".
- **Data split**: matches are shuffled with a fixed seed and split 70 % training, 15 % validation and 15 % test. Draws are left out because they have no winner.
- **Normalization**: each input is standardized with the mean and standard deviation of the training set only; those values are saved with the model.
- **Training**: Adam (learning rate 0.001), binary cross-entropy, batches of 32. During the experiments, training stops after 15 epochs without improvement in validation loss.
- **Baseline**: every result is shown next to the accuracy of always answering "home team won".

## Results

With 1909 matches from the 2013–2026 seasons (7 draws left out), every architecture in the grid reached between 86.9 % and 87.6 % mean validation accuracy, against 59.3 % for the baseline. The default final model is one hidden layer of 16 neurons trained for 40 epochs: it tied for the best validation accuracy (87.6 %) and reached its lowest validation loss after about 40 epochs. On the test set it scored 83.9 % (240 of 286 matches), against 53.1 % for the baseline. Line breaks and all run metres were the most important inputs. A network with no hidden layer reached the same validation accuracy, so the relation between these statistics and the result is almost linear.

## Comparison with other classifiers

`npm run compare` trains two classic classifiers on the same 11 inputs and the same training, validation and test sets as the network, then shows the three side by side.

- **Decision tree** (CART with the Gini index): asks questions such as "line breaks (home − away) ≤ 0.5?" until it reaches a leaf with the majority result. It uses the raw values, so its rules read in real units; the first levels are printed. Depths 1 to 10 are tried on the validation set (each leaf keeps at least 5 matches).
- **k nearest neighbours**: classifies a match with the majority result of the k most similar training matches (Euclidean distance on standardized inputs). Odd k from 1 to 31 are tried on the validation set, so the vote never ties.

The depth and k with the best validation accuracy are kept (on a tie, the smaller one). Then the saved network, the tree and k-NN are each measured once on the test set: accuracy, precision and recall for each class, and the confusion matrix. Train the network first; the comparison stops if the saved network was trained on a different set of matches.

Both classifiers are written from scratch in `src/classifiers` (about 250 lines), without extra libraries.

## Project structure

```
src/
├── config/        Settings read from the environment
├── domain/        Shared types: MatchRecord, TeamStatistics
├── database/      Drizzle schema, connection and MatchRepository
├── scraper/       NRL.com client, request throttling, match parser and scraper
├── network/       Dataset, scaler, model factory, trainer, experiments, model storage, predictor
├── classifiers/   Decision tree, k nearest neighbours, metrics and the comparison
├── app/           Service container and use cases that connect the modules
└── cli/           Ink terminal interface: components, screens and command parsing
test/              Unit tests (node:test)
samples/           Example NRL.com page data used by the tests
```

### Design

- **Layers**: the CLI only calls use cases in `src/app/use-cases`; the use cases combine the database, scraper and network modules, which do not know about each other or about the interface.
- **Repository** (`MatchRepository`): the rest of the code works with `MatchRecord` objects and never with tables.
- **Dependency injection** (`ServiceContainer`): services are created lazily and receive their dependencies through their constructors, so they can be replaced in tests (for example with an in-memory database).
- **Factory** (`ModelFactory`): builds a network from an architecture description.
- **Observer**: the scraper and the experiment runner report progress through listener interfaces, which the screens implement to update the interface.

## Development

```bash
npm run typecheck   # TypeScript type checking
npm test            # unit tests
```

The schema lives in `src/database/schema`. After changing it, run `npm run db:push` (or `npm run db:generate` to create SQL migrations in `drizzle/`).
