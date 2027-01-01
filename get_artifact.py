import json, urllib.request

run_id = '53191537911'

api_url = f'https://api.github.com/repos/Ayush-Ashutosh-Gupta/Symposium/actions/runs/{run_id}/artifacts'

req = urllib.request.Request(api_url, headers={
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'Python',
    'X-GitHub-Api-Version': '2022-11-28'
})

with urllib.request.urlopen(req, timeout=30) as resp:
    data = json.load(resp)
    artifacts = data.get('artifacts', [])
    print(f'Total artifacts: {len(artifacts)}')
    
    for artifact in artifacts:
        if artifact['name'] == 'symposium-debug-apk':
            print(f'\nFound artifact: ID={artifact["id"]}')
            print(f'Artifact URL: {artifact["url"]}')
            
            archive_url = artifact.get('archive_download_url')
            if archive_url:
                print(f'Archive download URL: {archive_url}')
                
                archive_req = urllib.request.Request(
                    archive_url,
                    headers={
                        'Accept': 'application/zip',
                        'User-Agent': 'Python',
                        'X-GitHub-Api-Version': '2022-11-28'
                    }
                )
                try:
                    with urllib.request.urlopen(archive_req, timeout=30) as archive_resp:
                        archive_data = archive_resp.read()
                        print(f'Downloaded archive: {len(archive_data)} bytes')
                        
                        import zipfile, io, hashlib
                        z = zipfile.ZipFile(io.BytesIO(archive_data))
                        for name in z.namelist():
                            if name.endswith('app-debug.apk'):
                                apk_data = z.read(name)
                                sha256 = hashlib.sha256(apk_data).hexdigest()
                                print(f'SHA256: {sha256}')
                                
                                with open('app-debug.apk', 'wb') as f:
                                    f.write(apk_data)
                                print('APK saved to app-debug.apk')
                                break
                except urllib.error.HTTPError as e:
                    print(f'Archive download HTTP Error: {e.code}')
            else:
                print('No archive_download_url found')