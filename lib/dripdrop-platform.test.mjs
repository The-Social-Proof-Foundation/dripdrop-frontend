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
      '0x9e8cc14c01947a95100a2d467d98f6aedd62001ef09ab66c02fe3b3956841525')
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
