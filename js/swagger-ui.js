const swaggerOptions = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Metropolia Minigame API',
            version: '1.0.0',
            description: 'Official backend documentation for the Unity minigame (Guest-First, API Key & HMAC Anti-Cheat)',
        },
        servers: [
            {
                url: 'http://localhost:3000',
                description: 'Local development server'
            },
            {
                url: 'https://backend-krdv.onrender.com/',
                description: 'Render Cloud Server (Production)'
            }
        ],
        components: {
            securitySchemes: {
                ApiKeyAuth: {
                    type: 'apiKey',
                    in: 'header',
                    name: 'x-api-key',
                    description: 'Static API Key for the Unity client (App-Level protection against bot spam).'
                }
            }
        },
        paths: {
            '/api/status': {
                get: {
                    summary: 'Health check',
                    description: 'Verifies that both the Express API and the MariaDB database connection are online and healthy.',
                    responses: {
                        200: { description: 'API and database connection operational.' },
                        500: { description: 'Database connection failed.' }
                    }
                }
            },
            '/api/users': {
                get: {
                    summary: 'Get users',
                    description: 'Fetches a list of players/users from the database. Supports result limiting and a name search.',
                    parameters: [
                        {
                            in: 'query',
                            name: 'limit',
                            schema: { 
                                type: 'integer',
                                default: 100
                            },
                            required: false,
                            description: 'Maximum number of users to return.'
                        },
                        {
                            in: 'query',
                            name: 'filter',
                            schema: { 
                                type: 'string',
                                default: 'none'
                            },
                            required: false,
                            description: 'Searches for usernames containing this text (e.g., "Alex"). "none" disables the search.'
                        }
                    ],
                    responses: {
                        200: { description: 'Successfully fetched the user list.' },
                        500: { description: 'Database connection or query failed.' }
                    }
                }
            },
            '/api/users/guest': {
                post: {
                    summary: 'Create guest user',
                    description: 'Registers a new user with a desired username, generates a unique GUID, and saves them to the database.',
                    security: [{ ApiKeyAuth: [] }],
                    requestBody: {
                        required: true,
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        username: { 
                                            type: 'string', 
                                            example: 'CyberNinja_99',
                                            description: 'Alphanumeric string (letters, numbers, underscores), 3 to 20 characters.'
                                        }
                                    },
                                    required: ['username']
                                }
                            }
                        }
                    },
                    responses: {
                        201: { description: 'User successfully created. Returns the generated GUID and username.' },
                        400: { description: 'Bad request: Invalid username format or length.' },
                        401: { description: 'Unauthorized: Invalid or missing API Key.' },
                        409: { description: 'Conflict: Username is already taken.' },
                        500: { description: 'Internal server or database error.' }
                    }
                }
            },
            '/api/scores': {
                get: {
                    summary: 'Retrieve highscores',
                    description: 'Fetches the top 100 scores in descending order. Can be optionally filtered by minigame ID.',
                    parameters: [
                        {
                            in: 'query',
                            name: 'minigame_id',
                            schema: { type: 'integer' },
                            required: false,
                            description: 'Optional ID of the minigame to filter results.'
                        },
                        {
                            in: 'query',
                            name: 'limit',
                            schema: { type: 'integer' },
                            required: false,
                            description: 'Optional limit how many queries should be in the result.'
                        },
                        {
                            in: 'query',
                            name: 'filter',
                            schema: { 
                                type: 'string',
                                enum: ['all', 'daily', 'monthly', 'year'], 
                                default: 'all'
                            },
                            required: false,
                            description: 'Optional filter to limit result to specific time interval.'
                        }
                    ],
                    responses: {
                        200: { description: 'List of highscores retrieved successfully.' },
                        500: { description: 'Failed to fetch scores from the database.' }
                    }
                },
                post: {
                    summary: 'Submit score securely',
                    description: 'Submits a score using the user player GUID. Verifies integrity using an HMAC/SHA256 anti-cheat signature.',
                    security: [{ ApiKeyAuth: [] }],
                    requestBody: {
                        required: true,
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        user_id: { 
                                            type: 'string', 
                                            format: 'uuid',
                                            example: '123e4567-e89b-12d3-a456-426614174000',
                                            description: 'The unique GUID of the player.'
                                        },
                                        minigame_id: { 
                                            type: 'integer', 
                                            example: 1,
                                            description: 'Foreign key ID of the played minigame.'
                                        },
                                        score: { 
                                            type: 'integer', 
                                            example: 1500,
                                            description: 'Achieved player score.'
                                        },
                                        hash: { 
                                            type: 'string', 
                                            example: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
                                            description: 'SHA-256 hash calculated as: sha256(user_id + score + GAME_SECRET).'
                                        },
                                        started_at: { 
                                            type: 'string', 
                                            example: '2026-09-14 12:00:00',
                                            description: 'Timestamp when the game round started (optional).'
                                        },
                                        ended_at: { 
                                            type: 'string', 
                                            example: '2026-09-14 12:05:00',
                                            description: 'Timestamp when the game round ended (optional).'
                                        }
                                    },
                                    required: ['user_id', 'minigame_id', 'score', 'hash']
                                }
                            }
                        }
                    },
                    responses: {
                        201: { description: 'Score verified and saved securely.' },
                        400: { description: 'Missing required fields.' },
                        401: { description: 'Unauthorized: Missing or invalid API Key.' },
                        403: { description: 'Forbidden: Anti-Cheat signature verification failed.' },
                        500: { description: 'Database error while saving the score.' }
                    }
                }
            },
            '/api/minigames': {
                get: {
                    summary: 'Retrieve minigames',
                    description: 'Fetches all minigames. Can be optionally filtered by minigame name.',
                    parameters: [
                        {
                            in: 'query',
                            name: 'filter',
                            schema: { 
                                type: 'string',
                                default: 'none'
                            },
                            required: false,
                            description: 'Optional filter by name to limit result.'
                        }
                    ],
                    responses: {
                        200: { description: 'List of minigames retrieved successfully.' },
                        500: { description: 'Failed to fetch minigames from the database.' }
                    }
                },
            }
        }
    },
    apis: []
};

module.exports = swaggerOptions;