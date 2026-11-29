CREATE TABLE IF NOT EXISTS incidents (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    service VARCHAR(100) NOT NULL,
    severity VARCHAR(32) NOT NULL DEFAULT 'medium',
    status VARCHAR(32) NOT NULL DEFAULT 'open',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO incidents (title, service, severity, status) VALUES
('API Gateway Latency Spike', 'gateway-edge', 'high', 'open'),
('PostgreSQL Connection Pool Saturation', 'orders-db', 'critical', 'investigating'),
('TLS Certificate Renewal Notice', 'auth-proxy', 'low', 'resolved')
ON CONFLICT DO NOTHING;
