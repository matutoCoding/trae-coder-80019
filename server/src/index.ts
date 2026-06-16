import express from 'express'
import cors from 'cors'
import fs from 'fs'
import path from 'path'
import router from './routes'
import { initMockData } from './data/mockData'

const app = express()
const PORT = process.env.PORT || 3001

const dataDir = path.join(__dirname, '../data')
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.use('/api', router)

app.get('/', (req, res) => {
  res.json({
    name: '汽修厂工位排程系统API',
    version: '1.0.0',
    endpoints: [
      '/api/health',
      '/api/stations',
      '/api/vehicles',
      '/api/bookings',
      '/api/platform-transactions',
      '/api/store-accounts',
      '/api/reconciliation',
      '/api/settlements'
    ]
  })
})

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`)
  console.log(`API available at http://localhost:${PORT}/api`)

  setTimeout(() => {
    initMockData()
  }, 1000)
})
