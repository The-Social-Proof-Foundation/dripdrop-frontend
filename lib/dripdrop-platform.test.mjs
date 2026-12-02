import test from 'node:test'
import assert from 'node:assert/strict'
import { dripdropPlatformAddress } from './dripdrop-platform.ts'

test('platform counts stay scoped to the selected network', () => {
  const keys = ['NEXT_PUBLIC_TESTNET_DRIPDROP_PLATFORM_ADDRESS',
    'NEXT_PUBLIC_LOCALNET_DRIPDROP_PLATFORM_ADDRESS', 'NEXT_PUBLIC_MAINNET_DRIPDROP_PLATFORM_ADDRESS']
  const previous = keys.map(key => process.env[key])
  try {
    for (const key of keys) delete process.env[key]
    assert.equal(dripdropPlatformAddress('testnet'),
      '0x8b069b6eb6810289257df6ee4e2fe3dae85dd4f679233154830d34609ee7b66e')
    assert.notEqual(dripdropPlatformAddress('localnet'), dripdropPlatformAddress('testnet'))
    assert.equal(dripdropPlatformAddress('mainnet'), '0x0')
    process.env.NEXT_PUBLIC_MAINNET_DRIPDROP_PLATFORM_ADDRESS = '0x123'
    assert.equal(dripdropPlatformAddress('mainnet'), '0x123')
    assert.notEqual(dripdropPlatformAddress('testnet'), '0x123')
  } finally {
    keys.forEach((key, index) => {
      if (previous[index] === undefined) delete process.env[key]
      else process.env[key] = previous[index]
    })
  }
})
