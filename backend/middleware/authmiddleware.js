const jwt = require("jsonwebtoken");

const authMiddleware = (request,response,next)=>{
    try{
        const authHeader = request.headers.authorization;

        if(!authHeader || !authHeader.startsWith("Bearer ")){
            return response.status(401).json({
                message:"authorization faild"
            })
        }
        const token = authHeader.split(" ")[1];

        const isVarifyed = jwt.verify(token,process.env.jwt_secret);

        request.user = {id:isVarifyed.id};
        next();

    }catch(e){
        return response.status(401).json({
            message:"invalid user"
        })
    }
}
module.exports = authMiddleware;